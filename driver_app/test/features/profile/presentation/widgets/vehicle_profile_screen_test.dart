import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_vehicle_profile.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/vehicle_profile_controller.dart';
import 'package:driver_app/features/profile/presentation/pages/vehicle_profile_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';
import '../../fixtures.dart';

void main() {
  late FakeDriverProfileRepository repository;
  late VehicleProfileController controller;

  setUp(() {
    repository = FakeDriverProfileRepository();
    controller = VehicleProfileController(GetDriverVehicleProfile(repository));
  });

  tearDown(() => controller.dispose());

  Future<void> pumpScreen(WidgetTester tester) async {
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

    testWidgets('should show vehicle and location fields when load succeeds',
        (tester) async {
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.sectionVehicle), findsOneWidget);
      expect(find.text(ProfileStrings.sectionLocation), findsOneWidget);
      expect(find.text('KL-07-AB-1234'), findsOneWidget);
      expect(find.text('Toyota Innova Crysta'), findsOneWidget);
      expect(find.text('Ernakulam'), findsOneWidget);
      expect(find.text('682030'), findsOneWidget);
      expect(find.text('Kakkanad'), findsOneWidget);
    });

    testWidgets(
      'should show Not provided for null vehicle and location fields',
      (tester) async {
        repository.vehicleResult =
            Right(sampleVehicleProfile(nullFields: true));

        await pumpScreen(tester);
        await tester.pumpAndSettle();

        expect(find.text(ProfileStrings.notProvided), findsWidgets);
        expect(find.text('KL-07-AB-1234'), findsNothing);
      },
    );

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
      expect(find.text('KL-07-AB-1234'), findsOneWidget);
    });

    testWidgets('should expose pull-to-refresh when loaded', (tester) async {
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.byType(RefreshIndicator), findsOneWidget);
    });
  });
}
