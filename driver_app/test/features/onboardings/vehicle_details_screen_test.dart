import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/fuel_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/gear_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_vehicle_details_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/pages/operating_location_screen.dart';
import 'package:driver_app/features/onboardings/presentation/pages/vehicle_details_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

class _FakeProfileRepository implements OnboardingProfileRepository {
  DriverVehicleCapabilities? lastCapabilities;
  Either<Failure, Unit> result = const Right(unit);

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
  Future<Either<Failure, Unit>> saveVehicleDetails(
    DriverVehicleCapabilities capabilities,
  ) async {
    lastCapabilities = capabilities;
    return result;
  }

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
      Future.value(const Left(ServerFailure('unused')));
}

Future<void> _pump(
  WidgetTester tester, {
  required SaveVehicleDetailsUseCase useCase,
}) async {
  tester.view.physicalSize = const Size(390 * 3, 1100 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);

  await tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.lightTheme,
      home: VehicleDetailsScreen(
        saveVehicleDetails: useCase,
        skipProfilePictureGate: true,
      ),
    ),
  );
  await tester.pump();
}

FilledButton _cta(WidgetTester tester) =>
    tester.widget<FilledButton>(find.byType(FilledButton).last);

Future<void> _tapVisible(WidgetTester tester, String label) async {
  final finder = find.text(label);
  await tester.ensureVisible(finder);
  await tester.pumpAndSettle();
  await tester.tap(finder);
  await tester.pump();
}

Future<void> _selectCarWithFuelAndGear(WidgetTester tester) async {
  await _tapVisible(tester, 'Car');
  await _tapVisible(tester, 'Electric');
  await _tapVisible(tester, 'Manual');
}

void main() {
  late _FakeProfileRepository repository;
  late SaveVehicleDetailsUseCase useCase;

  setUp(() {
    repository = _FakeProfileRepository();
    useCase = SaveVehicleDetailsUseCase(repository);
  });

  testWidgets('hides fuel and gear until Car is selected', (tester) async {
    await _pump(tester, useCase: useCase);

    expect(find.text(OnboardingStrings.vehicleTitle), findsOneWidget);
    expect(find.text(OnboardingStrings.vehicleTypeLabel), findsOneWidget);
    expect(find.text(OnboardingStrings.fuelTypeLabel), findsNothing);
    expect(find.text(OnboardingStrings.gearTypeLabel), findsNothing);
    expect(find.text('Car'), findsOneWidget);
    expect(find.text('Pickup'), findsOneWidget);
    expect(find.text('Van'), findsOneWidget);
    expect(find.text('Traveller'), findsOneWidget);
    expect(_cta(tester).onPressed, isNull);

    await _tapVisible(tester, 'Pickup');
    expect(_cta(tester).onPressed, isNotNull);
    expect(find.text(OnboardingStrings.fuelTypeLabel), findsNothing);

    await _tapVisible(tester, 'Car');
    expect(find.text(OnboardingStrings.fuelTypeLabel), findsOneWidget);
    expect(find.text(OnboardingStrings.gearTypeLabel), findsOneWidget);
    expect(_cta(tester).onPressed, isNull);
  });

  testWidgets('Continue stays disabled for Car until fuel and gear are set',
      (tester) async {
    await _pump(tester, useCase: useCase);

    await _tapVisible(tester, 'Car');
    expect(_cta(tester).onPressed, isNull);

    await _tapVisible(tester, 'Electric');
    expect(_cta(tester).onPressed, isNull);

    await _tapVisible(tester, 'Manual');
    expect(_cta(tester).onPressed, isNotNull);
  });

  testWidgets('allows multi-select and clears fuel/gear when Car is removed',
      (tester) async {
    await _pump(tester, useCase: useCase);

    await _tapVisible(tester, 'Car');
    await _tapVisible(tester, 'Pickup');
    await _tapVisible(tester, 'Electric');
    await _tapVisible(tester, 'Fuel');
    await _tapVisible(tester, 'Manual');
    await _tapVisible(tester, 'Automatic');
    expect(_cta(tester).onPressed, isNotNull);

    // Deselect Car — fuel/gear hide and Continue stays enabled via Pickup.
    await _tapVisible(tester, 'Car');
    expect(find.text(OnboardingStrings.fuelTypeLabel), findsNothing);
    expect(_cta(tester).onPressed, isNotNull);
  });

  testWidgets('successful car submit navigates to operating location',
      (tester) async {
    await _pump(tester, useCase: useCase);
    await _selectCarWithFuelAndGear(tester);

    await tester.tap(find.byType(FilledButton).last);
    await tester.pumpAndSettle();

    expect(find.byType(OperatingLocationScreen), findsOneWidget);
    expect(repository.lastCapabilities, isNotNull);
    expect(repository.lastCapabilities!.vehicleTypes, {VehicleType.car});
    expect(repository.lastCapabilities!.fuelTypes, {FuelType.electric});
    expect(repository.lastCapabilities!.gearTypes, {GearType.manual});
  });

  testWidgets('non-car submit defaults fuel and gear for the API',
      (tester) async {
    await _pump(tester, useCase: useCase);
    await _tapVisible(tester, 'Van');

    await tester.tap(find.byType(FilledButton).last);
    await tester.pumpAndSettle();

    expect(find.byType(OperatingLocationScreen), findsOneWidget);
    expect(repository.lastCapabilities!.vehicleTypes, {VehicleType.van});
    expect(repository.lastCapabilities!.fuelTypeApiValues, ['FUEL']);
    expect(repository.lastCapabilities!.gearTypeApiValues, ['MANUAL']);
  });

  testWidgets('failed submit keeps the screen and shows an error',
      (tester) async {
    repository.result = const Left(ServerFailure('Could not save'));
    await _pump(tester, useCase: useCase);
    await _selectCarWithFuelAndGear(tester);

    await tester.tap(find.byType(FilledButton).last);
    await tester.pumpAndSettle();

    expect(find.byType(VehicleDetailsScreen), findsOneWidget);
    expect(find.text('Could not save'), findsOneWidget);
    expect(find.byType(OperatingLocationScreen), findsNothing);
  });
}
