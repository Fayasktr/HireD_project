import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/get_residential_address_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_residential_address_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/pages/address_details_screen.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_prefixed_field.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

class _FakeProfileRepository implements OnboardingProfileRepository {
  DriverResidentialAddress? lastAddress;
  Either<Failure, Unit> saveResult = const Right(unit);
  DriverResidentialAddress? prefilledAddress;

  @override
  Future<Either<Failure, PickedDocumentImage>> compressProfilePicture(
    PickedDocumentImage image,
  ) async =>
      Right(image);

  @override
  Future<Either<Failure, Unit>> uploadProfilePicture(
    PickedDocumentImage image,
  ) async =>
      const Right(unit);

  @override
  Future<bool> isProfilePictureUploaded() async => true;

  @override
  Future<void> setProfilePictureUploaded({required bool value}) async {}

  @override
  Future<String?> readDriverName() async => null;

  @override
  Future<Either<Failure, Unit>> saveResidentialAddress(
    DriverResidentialAddress address,
  ) async {
    lastAddress = address;
    return saveResult;
  }

  @override
  Future<Either<Failure, DriverResidentialAddress>>
      getResidentialAddress() async => prefilledAddress != null
          ? Right(prefilledAddress!)
          : Left(const ServerFailure('not implemented'));

  @override
  Future<Either<Failure, Unit>> saveVehicleDetails(
    DriverVehicleCapabilities capabilities,
  ) async =>
      const Right(unit);

  @override
  Future<Either<Failure, Unit>> saveOperatingLocation(
    OperatingLocation location,
  ) async =>
      const Right(unit);

  @override
  Future<Either<Failure, Unit>> saveBankDetails(DriverBankDetails details) =>
      Future.value(const Right(unit));

  @override
  Future<bool> isBankDetailsSaved() async => false;

  @override
  Future<void> setBankDetailsSaved({required bool value}) async {}

  @override
  Future<Either<Failure, DriverBankAccount>> getBankDetails() =>
      Future.value(
        const Right(
          DriverBankAccount(
            accountHolderName: 'Ravi',
            accountNumberMasked: 'XXXXXXXX9012',
            ifscCode: 'SBIN0001234',
          ),
        ),
      );
}

Future<void> _pump(
  WidgetTester tester, {
  VoidCallback? onContinue,
  SaveResidentialAddressUseCase? saveAddress,
  GetResidentialAddressUseCase? getAddress,
}) async {
  tester.view.physicalSize = const Size(390 * 3, 1200 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);

  await tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.lightTheme,
      home: AddressDetailsScreen(
        onContinue: onContinue,
        saveAddress: saveAddress,
        getAddress: getAddress ??
            GetResidentialAddressUseCase(_FakeProfileRepository()),
      ),
    ),
  );
  await tester.pump();
  await tester.pump();
}

AppButton _cta(WidgetTester tester) =>
    tester.widget<AppButton>(find.byType(AppButton));

Finder get _ctaFinder => find.byType(AppButton);

Future<void> _fillAddressBlock(
  WidgetTester tester, {
  required int blockIndex,
  required String house,
  required String street,
  required String district,
  required String state,
  required String pin,
}) async {
  final fields = find.byType(OnboardingPrefixedField);
  // Each block has 5 fields; permanent = 0–4, current = 5–9.
  final base = blockIndex * 5;

  Future<void> enter(int offset, String value) async {
    final field = fields.at(base + offset);
    await tester.ensureVisible(field);
    await tester.enterText(field, value);
    await tester.pump();
  }

  await enter(0, house);
  await enter(1, street);
  await enter(2, district);
  await enter(3, state);
  await enter(4, pin);
}

void main() {
  testWidgets('renders permanent, checkbox, current, and disabled Continue',
      (tester) async {
    await _pump(tester);

    expect(find.text(OnboardingStrings.addressTitle), findsOneWidget);
    expect(
      find.text(OnboardingStrings.permanentAddressSection),
      findsOneWidget,
    );
    expect(
      find.text(OnboardingStrings.currentAddressSection),
      findsOneWidget,
    );
    expect(
      find.text(OnboardingStrings.sameAsPermanentLabel),
      findsOneWidget,
    );
    expect(
      find.text(
        OnboardingStrings.stepLabel(3, AppDimensions.onboardingTotalSteps),
      ),
      findsOneWidget,
    );
    expect(_cta(tester).enabled, isFalse);
  });

  testWidgets('Continue stays disabled until permanent address is complete',
      (tester) async {
    await _pump(tester);

    await _fillAddressBlock(
      tester,
      blockIndex: 0,
      house: 'Rose Villa',
      street: 'MG Road',
      district: 'Ernakulam',
      state: 'Kerala',
      pin: '6820',
    );
    expect(_cta(tester).enabled, isFalse);

    await _fillAddressBlock(
      tester,
      blockIndex: 0,
      house: 'Rose Villa',
      street: 'MG Road',
      district: 'Ernakulam',
      state: 'Kerala',
      pin: '682030',
    );
    // Current address still empty and checkbox unchecked.
    expect(_cta(tester).enabled, isFalse);
  });

  testWidgets('same-as-permanent copies values and enables Continue',
      (tester) async {
    var continued = false;
    await _pump(tester, onContinue: () => continued = true);

    await _fillAddressBlock(
      tester,
      blockIndex: 0,
      house: 'Rose Villa',
      street: 'MG Road',
      district: 'Ernakulam',
      state: 'Kerala',
      pin: '682030',
    );

    await tester.ensureVisible(find.text(OnboardingStrings.sameAsPermanentLabel));
    await tester.tap(find.text(OnboardingStrings.sameAsPermanentLabel));
    await tester.pump();

    final fields = tester
        .widgetList<OnboardingPrefixedField>(find.byType(OnboardingPrefixedField))
        .toList();
    expect(fields.length, 10);
    for (var i = 5; i < 10; i++) {
      expect(fields[i].enabled, isFalse);
    }
    expect(fields[5].controller.text, 'Rose Villa');
    expect(fields[9].controller.text, '682030');
    expect(_cta(tester).enabled, isTrue);

    await tester.tap(_ctaFinder);
    await tester.pump();
    expect(continued, isTrue);
  });

  testWidgets('current address fields re-enable when checkbox cleared',
      (tester) async {
    await _pump(tester);

    await _fillAddressBlock(
      tester,
      blockIndex: 0,
      house: 'Rose Villa',
      street: 'MG Road',
      district: 'Ernakulam',
      state: 'Kerala',
      pin: '682030',
    );

    await tester.tap(find.text(OnboardingStrings.sameAsPermanentLabel));
    await tester.pump();
    await tester.tap(find.text(OnboardingStrings.sameAsPermanentLabel));
    await tester.pump();

    final fields = tester
        .widgetList<OnboardingPrefixedField>(find.byType(OnboardingPrefixedField))
        .toList();
    for (var i = 5; i < 10; i++) {
      expect(fields[i].enabled, isTrue);
    }
    // Copied permanent values remain, so both blocks are still complete.
    expect(_cta(tester).enabled, isTrue);
  });

  testWidgets('separate current address enables Continue when both complete',
      (tester) async {
    var continued = false;
    await _pump(tester, onContinue: () => continued = true);

    await _fillAddressBlock(
      tester,
      blockIndex: 0,
      house: 'Rose Villa',
      street: 'MG Road',
      district: 'Ernakulam',
      state: 'Kerala',
      pin: '682030',
    );
    await _fillAddressBlock(
      tester,
      blockIndex: 1,
      house: 'Green Nest',
      street: 'Infopark',
      district: 'Ernakulam',
      state: 'Kerala',
      pin: '682042',
    );

    expect(_cta(tester).enabled, isTrue);
    await tester.tap(_ctaFinder);
    await tester.pump();
    expect(continued, isTrue);
  });

  testWidgets('checking same-as after filling both uses permanent values',
      (tester) async {
    await _pump(tester);

    await _fillAddressBlock(
      tester,
      blockIndex: 0,
      house: 'Permanent House',
      street: 'Perm Street',
      district: 'Thrissur',
      state: 'Kerala',
      pin: '680001',
    );
    await _fillAddressBlock(
      tester,
      blockIndex: 1,
      house: 'Current House',
      street: 'Curr Street',
      district: 'Ernakulam',
      state: 'Kerala',
      pin: '682030',
    );

    await tester.tap(find.text(OnboardingStrings.sameAsPermanentLabel));
    await tester.pump();

    final fields = tester
        .widgetList<OnboardingPrefixedField>(find.byType(OnboardingPrefixedField))
        .toList();
    expect(fields[5].controller.text, 'Permanent House');
    expect(fields[6].controller.text, 'Perm Street');
    expect(fields[7].controller.text, 'Thrissur');
    expect(fields[9].controller.text, '680001');
  });

  testWidgets('Continue saves via use case then invokes onContinue',
      (tester) async {
    final repository = _FakeProfileRepository();
    var continued = false;
    await _pump(
      tester,
      saveAddress: SaveResidentialAddressUseCase(repository),
      onContinue: () => continued = true,
    );

    await _fillAddressBlock(
      tester,
      blockIndex: 0,
      house: 'Rose Villa',
      street: 'MG Road',
      district: 'Ernakulam',
      state: 'Kerala',
      pin: '682030',
    );
    await tester.tap(find.text(OnboardingStrings.sameAsPermanentLabel));
    await tester.pump();

    await tester.tap(_ctaFinder);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));

    expect(repository.lastAddress, isNotNull);
    expect(repository.lastAddress!.sameAsPermanent, isTrue);
    expect(repository.lastAddress!.permanent.pinCode, '682030');
    expect(continued, isTrue);
  });

  testWidgets('Continue with unchanged prefilled address skips the save',
      (tester) async {
    const fields = ResidentialAddressFields(
      houseName: 'Rose Villa',
      addressLine: 'MG Road',
      district: 'Ernakulam',
      state: 'Kerala',
      pinCode: '682030',
    );
    final repository = _FakeProfileRepository()
      ..prefilledAddress = const DriverResidentialAddress(
        sameAsPermanent: true,
        permanent: fields,
        current: fields,
      );
    var continued = false;
    await _pump(
      tester,
      saveAddress: SaveResidentialAddressUseCase(repository),
      getAddress: GetResidentialAddressUseCase(repository),
      onContinue: () => continued = true,
    );

    await tester.tap(_ctaFinder);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));

    // Already on the server and untouched — navigate without re-saving.
    expect(repository.lastAddress, isNull);
    expect(continued, isTrue);
  });

  testWidgets('save failure keeps address screen and does not navigate',
      (tester) async {
    final repository = _FakeProfileRepository()
      ..saveResult = const Left(ServerFailure('Could not save address'));
    await _pump(
      tester,
      saveAddress: SaveResidentialAddressUseCase(repository),
    );

    await _fillAddressBlock(
      tester,
      blockIndex: 0,
      house: 'Rose Villa',
      street: 'MG Road',
      district: 'Ernakulam',
      state: 'Kerala',
      pin: '682030',
    );
    await tester.tap(find.text(OnboardingStrings.sameAsPermanentLabel));
    await tester.pump();
    await tester.tap(_ctaFinder);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));

    expect(find.byType(AddressDetailsScreen), findsOneWidget);
    expect(find.text(OnboardingStrings.addressTitle), findsOneWidget);
  });
}
