import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/data/datasources/office_zones_datasource.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_vehicle_capabilities.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_vehicle_profile.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_location.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_vehicle_capabilities.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/vehicle_profile_controller.dart';
import 'package:driver_app/features/profile/presentation/pages/vehicle_profile_screen.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';
import '../../fixtures.dart';

void main() {
  late FakeDriverProfileRepository repository;
  late VehicleProfileController controller;

  setUp(() {
    repository = FakeDriverProfileRepository();
    controller = VehicleProfileController(
      getVehicleProfile: GetDriverVehicleProfile(repository),
      getVehicleCapabilities: GetDriverVehicleCapabilities(repository),
      updateVehicleCapabilities: UpdateDriverVehicleCapabilities(repository),
      updateLocation: UpdateDriverLocation(repository),
      officeZonesDataSource: MockOfficeZonesDataSource(),
    );
  });

  tearDown(() => controller.dispose());

  Future<void> pumpScreen(WidgetTester tester) async {
    tester.view.physicalSize = const Size(390 * 3, 1200 * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(
      MaterialApp(
        home: VehicleProfileScreen(controller: controller),
      ),
    );
  }

  group('VehicleProfileScreen', () {
    testWidgets('should show loading label while vehicle profile is loading',
        (tester) async {
      final gate = Completer<void>();
      repository.gate = () => gate.future;
      addTearDown(() {
        if (!gate.isCompleted) gate.complete();
      });

      await pumpScreen(tester);
      await tester.pump();

      expect(find.text(ProfileStrings.loadingLabel), findsOneWidget);
      expect(find.text(ProfileStrings.vehicleDetailsTitle), findsOneWidget);

      gate.complete();
      await tester.pumpAndSettle();
    });

    testWidgets('should show location + capabilities UI when load succeeds',
        (tester) async {
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(OnboardingStrings.locationTitle), findsOneWidget);
      expect(find.text(OnboardingStrings.vehicleTitle), findsOneWidget);
      expect(find.text('Kochi'), findsOneWidget);
      expect(find.text('Car'), findsOneWidget);
      expect(find.text('Van'), findsOneWidget);
      expect(find.text(ProfileStrings.vehicleSaveCta), findsOneWidget);
    });

    testWidgets('should save location then capabilities and show success',
        (tester) async {
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      await tester.tap(find.text(ProfileStrings.vehicleSaveCta));
      await tester.pumpAndSettle();

      expect(repository.updateLocationCalls, 1);
      expect(repository.lastUpdatedZone, 'Kochi');
      expect(
        repository.lastUpdatedRegionId,
        '22222222-2222-4222-8222-222222222222',
      );
      expect(repository.updateVehicleCapabilitiesCalls, 1);
      expect(
        find.text(ProfileStrings.vehicleCapabilitiesUpdated),
        findsOneWidget,
      );
    });

    testWidgets('should show error snackbar when location save fails',
        (tester) async {
      repository.updateLocationResult =
          const Left(ValidationFailure('Selected region is invalid'));

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      await tester.tap(find.text(ProfileStrings.vehicleSaveCta));
      await tester.pumpAndSettle();

      expect(find.text('Selected region is invalid'), findsOneWidget);
      expect(repository.updateVehicleCapabilitiesCalls, 0);
    });

    testWidgets('should show no-internet state with retry when offline',
        (tester) async {
      repository.vehicleResult = const Left(NetworkFailure());

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.errorNoInternetTitle), findsOneWidget);
      expect(find.text(ProfileStrings.retry), findsOneWidget);
    });

    testWidgets('should show error state with retry when server fails',
        (tester) async {
      repository.vehicleResult = const Left(ServerFailure('boom'));

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.errorTitle), findsOneWidget);
      expect(find.text(ProfileStrings.retry), findsOneWidget);
    });

    testWidgets('should show unauthorized state when session is expired',
        (tester) async {
      repository.vehicleResult = const Left(UnauthorizedFailure());

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.unauthorizedTitle), findsOneWidget);
    });

    testWidgets('should load again when retry is tapped after network failure',
        (tester) async {
      repository.vehicleResult = const Left(NetworkFailure());
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      repository.vehicleResult = Right(sampleVehicleProfile());
      await tester.tap(find.text(ProfileStrings.retry));
      await tester.pumpAndSettle();

      expect(repository.vehicleCalls, 2);
      expect(find.text('Kochi'), findsOneWidget);
    });

    testWidgets('should expose pull-to-refresh when loaded', (tester) async {
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.byType(RefreshIndicator), findsOneWidget);
    });
  });
}
