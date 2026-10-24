import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_vehicle_profile.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:driver_app/features/profile/presentation/controllers/vehicle_profile_controller.dart';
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

  group('VehicleProfileController load', () {
    test('should expose loading then loaded when vehicle profile succeeds',
        () async {
      repository.delay = const Duration(milliseconds: 30);
      final future = controller.load();

      expect(controller.phase, ProfileLoadPhase.loading);

      await future;

      expect(controller.phase, ProfileLoadPhase.loaded);
      expect(controller.profile?.vehicle.vehicleNumber, 'KL-07-AB-1234');
    });

    test('should keep null vehicle and location fields when API returns nulls',
        () async {
      repository.vehicleResult = Right(sampleVehicleProfile(nullFields: true));

      await controller.load();

      expect(controller.phase, ProfileLoadPhase.loaded);
      expect(controller.profile?.location.district, isNull);
      expect(controller.profile?.vehicle.vehicleType, isNull);
    });

    test('should map NetworkFailure to noInternet phase', () async {
      repository.vehicleResult = const Left(NetworkFailure());

      await controller.load();

      expect(controller.phase, ProfileLoadPhase.noInternet);
    });

    test('should map ServerFailure to error phase', () async {
      repository.vehicleResult = const Left(ServerFailure('boom'));

      await controller.load();

      expect(controller.phase, ProfileLoadPhase.error);
    });

    test('should map UnauthorizedFailure to unauthorized phase', () async {
      repository.vehicleResult = const Left(UnauthorizedFailure());

      await controller.load();

      expect(controller.phase, ProfileLoadPhase.unauthorized);
    });

    test('should ignore duplicate load while a request is in flight', () async {
      final gate = Completer<void>();
      repository.gate = () => gate.future;

      final first = controller.load();
      final second = controller.load();
      gate.complete();
      await Future.wait([first, second]);

      expect(repository.vehicleCalls, 1);
    });

    test('should reload when retry is called after failure', () async {
      repository.vehicleResult = const Left(NetworkFailure());
      await controller.load();
      repository.vehicleResult = Right(sampleVehicleProfile());

      await controller.retry();

      expect(controller.phase, ProfileLoadPhase.loaded);
      expect(repository.vehicleCalls, 2);
    });
  });
}
