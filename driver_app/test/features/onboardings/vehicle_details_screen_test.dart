import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/data/datasources/office_zones_datasource.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/entities/fuel_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/gear_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_operating_location_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_vehicle_details_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/onboarding_session_controller.dart';
import 'package:driver_app/features/onboardings/presentation/pages/document_onboarding_flow.dart';
import 'package:driver_app/features/onboardings/presentation/pages/vehicle_details_screen.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

class _FakeProfileRepository implements OnboardingProfileRepository {
  DriverVehicleCapabilities? lastCapabilities;
  OperatingLocation? lastLocation;
  Either<Failure, Unit> vehicleResult = const Right(unit);
  Either<Failure, Unit> locationResult = const Right(unit);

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
  ) async => const Right(unit);

  @override
  Future<Either<Failure, DriverResidentialAddress>> getResidentialAddress() async =>
      Left(const ServerFailure('not implemented'));
@override
  Future<Either<Failure, Unit>> saveVehicleDetails(
    DriverVehicleCapabilities capabilities,
  ) async {
    lastCapabilities = capabilities;
    return vehicleResult;
  }

  @override
  Future<Either<Failure, Unit>> saveOperatingLocation(
    OperatingLocation location,
  ) async {
    lastLocation = location;
    return locationResult;
  }

  @override
  Future<Either<Failure, Unit>> saveBankDetails(DriverBankDetails details) =>
      Future.value(const Right(unit));

  @override
  Future<bool> isBankDetailsSaved() async => false;

  @override
  Future<void> setBankDetailsSaved({required bool value}) async {}

  @override
  Future<Either<Failure, DriverBankAccount>> getBankDetails() =>
      Future.value(const Left(ServerFailure('unused')));
}

Future<void> _pump(
  WidgetTester tester, {
  required SaveVehicleDetailsUseCase vehicleUseCase,
  required SaveOperatingLocationUseCase locationUseCase,
}) async {
  tester.view.physicalSize = const Size(390 * 3, 1400 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);

  await tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.lightTheme,
      home: VehicleDetailsScreen(
        saveVehicleDetails: vehicleUseCase,
        saveOperatingLocation: locationUseCase,
        officeZonesDataSource: MockOfficeZonesDataSource(),
        skipProfilePictureGate: true,
        // Fresh session per test — production shares one per onboarding.
        session: OnboardingSessionController(),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

AppButton _cta(WidgetTester tester) =>
    tester.widget<AppButton>(find.byType(AppButton).last);

Future<void> _tapVisible(WidgetTester tester, String label) async {
  final finder = find.text(label);
  await tester.ensureVisible(finder);
  await tester.pumpAndSettle();
  await tester.tap(finder);
  await tester.pumpAndSettle();
}

Future<void> _selectOfficeZone(WidgetTester tester) async {
  await _tapVisible(tester, OnboardingStrings.officeZoneHint);
  await _tapVisible(tester, 'Kochi');
  await _tapVisible(tester, OnboardingStrings.doneLabel);
}

Future<void> _selectCarWithFuelAndGear(WidgetTester tester) async {
  await _tapVisible(tester, 'Car');
  await _tapVisible(tester, 'Electric');
  await _tapVisible(tester, 'Manual');
}

void main() {
  late _FakeProfileRepository repository;
  late SaveVehicleDetailsUseCase vehicleUseCase;
  late SaveOperatingLocationUseCase locationUseCase;

  setUp(() {
    repository = _FakeProfileRepository();
    vehicleUseCase = SaveVehicleDetailsUseCase(repository);
    locationUseCase = SaveOperatingLocationUseCase(repository);
  });

  testWidgets('shows location before vehicle capabilities', (tester) async {
    await _pump(
      tester,
      vehicleUseCase: vehicleUseCase,
      locationUseCase: locationUseCase,
    );

    expect(find.text(OnboardingStrings.locationTitle), findsOneWidget);
    expect(find.text(OnboardingStrings.vehicleTitle), findsOneWidget);
    expect(find.text(OnboardingStrings.fuelTypeLabel), findsNothing);
    expect(find.text(OnboardingStrings.gearTypeLabel), findsNothing);
    expect(_cta(tester).enabled, isFalse);

    await _selectOfficeZone(tester);
    await _tapVisible(tester, 'Pickup');
    expect(_cta(tester).enabled, isTrue);
  });

  testWidgets('hides fuel and gear until Car is selected', (tester) async {
    await _pump(
      tester,
      vehicleUseCase: vehicleUseCase,
      locationUseCase: locationUseCase,
    );
    await _selectOfficeZone(tester);

    await _tapVisible(tester, 'Pickup');
    expect(find.text(OnboardingStrings.fuelTypeLabel), findsNothing);

    await _tapVisible(tester, 'Car');
    expect(find.text(OnboardingStrings.fuelTypeLabel), findsOneWidget);
    expect(find.text(OnboardingStrings.gearTypeLabel), findsOneWidget);
    expect(_cta(tester).enabled, isFalse);
  });

  testWidgets('Continue stays disabled for Car until fuel and gear are set',
      (tester) async {
    await _pump(
      tester,
      vehicleUseCase: vehicleUseCase,
      locationUseCase: locationUseCase,
    );
    await _selectOfficeZone(tester);

    await _tapVisible(tester, 'Car');
    expect(_cta(tester).enabled, isFalse);

    await _tapVisible(tester, 'Electric');
    expect(_cta(tester).enabled, isFalse);

    await _tapVisible(tester, 'Manual');
    expect(_cta(tester).enabled, isTrue);
  });

  testWidgets('allows multi-select and clears fuel/gear when Car is removed',
      (tester) async {
    await _pump(
      tester,
      vehicleUseCase: vehicleUseCase,
      locationUseCase: locationUseCase,
    );
    await _selectOfficeZone(tester);

    await _tapVisible(tester, 'Car');
    await _tapVisible(tester, 'Pickup');
    await _tapVisible(tester, 'Electric');
    await _tapVisible(tester, 'Fuel');
    await _tapVisible(tester, 'Manual');
    await _tapVisible(tester, 'Automatic');
    expect(_cta(tester).enabled, isTrue);

    await _tapVisible(tester, 'Car');
    expect(find.text(OnboardingStrings.fuelTypeLabel), findsNothing);
    expect(_cta(tester).enabled, isTrue);
  });

  testWidgets('successful car submit navigates to document flow',
      (tester) async {
    await _pump(
      tester,
      vehicleUseCase: vehicleUseCase,
      locationUseCase: locationUseCase,
    );
    await _selectOfficeZone(tester);
    await _selectCarWithFuelAndGear(tester);

    await tester.tap(find.byType(AppButton).last);
    await tester.pump(); // start async save
    await tester.pump(const Duration(milliseconds: 50));

    expect(find.byType(DocumentOnboardingFlow), findsOneWidget);
    expect(repository.lastLocation?.zone, 'Kochi');
    expect(
      repository.lastLocation?.regionId,
      '22222222-2222-4222-8222-222222222222',
    );
    expect(
      repository.lastLocation?.regionIds,
      ['22222222-2222-4222-8222-222222222222'],
    );
    expect(repository.lastCapabilities, isNotNull);
    expect(repository.lastCapabilities!.vehicleTypes, {VehicleType.car});
    expect(repository.lastCapabilities!.fuelTypes, {FuelType.electric});
    expect(repository.lastCapabilities!.gearTypes, {GearType.manual});
  });

  testWidgets('non-car submit defaults fuel and gear for the API',
      (tester) async {
    await _pump(
      tester,
      vehicleUseCase: vehicleUseCase,
      locationUseCase: locationUseCase,
    );
    await _selectOfficeZone(tester);
    await _tapVisible(tester, 'Van');

    await tester.tap(find.byType(AppButton).last);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));

    expect(find.byType(DocumentOnboardingFlow), findsOneWidget);
    expect(repository.lastCapabilities!.vehicleTypes, {VehicleType.van});
    expect(repository.lastCapabilities!.fuelTypeApiValues, ['FUEL']);
    expect(repository.lastCapabilities!.gearTypeApiValues, ['MANUAL']);
  });

  testWidgets('saves multiple interested regions with first as primary',
      (tester) async {
    await _pump(
      tester,
      vehicleUseCase: vehicleUseCase,
      locationUseCase: locationUseCase,
    );

    await _tapVisible(tester, OnboardingStrings.officeZoneHint);
    await _tapVisible(tester, 'Kochi');
    await _tapVisible(tester, 'Trivandrum');
    await _tapVisible(tester, OnboardingStrings.doneLabel);
    await _tapVisible(tester, 'Van');

    await tester.tap(find.byType(AppButton).last);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));

    expect(find.byType(DocumentOnboardingFlow), findsOneWidget);
    expect(repository.lastLocation?.zone, 'Kochi');
    expect(
      repository.lastLocation?.regionId,
      '22222222-2222-4222-8222-222222222222',
    );
    expect(repository.lastLocation?.regionIds, [
      '22222222-2222-4222-8222-222222222222',
      '11111111-1111-4111-8111-111111111111',
    ]);
  });

  testWidgets('failed vehicle submit keeps the screen and shows an error',
      (tester) async {
    repository.vehicleResult = const Left(ServerFailure('Could not save'));
    await _pump(
      tester,
      vehicleUseCase: vehicleUseCase,
      locationUseCase: locationUseCase,
    );
    await _selectOfficeZone(tester);
    await _selectCarWithFuelAndGear(tester);

    await tester.tap(find.byType(AppButton).last);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));

    expect(find.byType(VehicleDetailsScreen), findsOneWidget);
    expect(find.text('Could not save'), findsOneWidget);
    expect(find.byType(DocumentOnboardingFlow), findsNothing);
  });
}
