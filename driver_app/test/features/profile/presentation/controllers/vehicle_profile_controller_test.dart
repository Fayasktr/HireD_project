import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/data/datasources/office_zones_datasource.dart';
import 'package:driver_app/features/onboardings/domain/entities/hired_office_zone.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:driver_app/features/profile/domain/entities/preferred_location.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_vehicle_capabilities.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_vehicle_profile.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_location.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_vehicle_capabilities.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:driver_app/features/profile/presentation/controllers/vehicle_profile_controller.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';
import '../../fixtures.dart';

void main() {
  late FakeDriverProfileRepository repository;
  late VehicleProfileController controller;

  VehicleProfileController buildController({
    OfficeZonesDataSource? zones,
  }) =>
      VehicleProfileController(
        getVehicleProfile: GetDriverVehicleProfile(repository),
        getVehicleCapabilities: GetDriverVehicleCapabilities(repository),
        updateVehicleCapabilities: UpdateDriverVehicleCapabilities(repository),
        updateLocation: UpdateDriverLocation(repository),
        officeZonesDataSource: zones ?? MockOfficeZonesDataSource(),
      );

  setUp(() {
    repository = FakeDriverProfileRepository();
    controller = buildController();
  });

  tearDown(() => controller.dispose());

  group('VehicleProfileController load', () {
    test('should expose loading then loaded when both APIs succeed', () async {
      repository.delay = const Duration(milliseconds: 30);
      final future = controller.load();

      expect(controller.phase, ProfileLoadPhase.loading);

      await future;

      expect(controller.phase, ProfileLoadPhase.loaded);
      expect(controller.selectedZone?.name, 'Kochi');
      expect(
        controller.selectedZone?.id,
        '22222222-2222-4222-8222-222222222222',
      );
      expect(controller.vehicleTypes, contains(VehicleType.car));
      expect(controller.canSave, isTrue);
      expect(controller.zonesLoadFailed, isFalse);
    });

    test('should match zone by regionId before name', () async {
      repository.vehicleResult = Right(
        sampleVehicleProfile().copyWith(
          location: const PreferredLocation(
            zone: 'Wrong Name',
            regionId: '11111111-1111-4111-8111-111111111111',
          ),
        ),
      );

      await controller.load();

      expect(controller.selectedZone?.name, 'Trivandrum');
      expect(
        controller.selectedZone?.id,
        '11111111-1111-4111-8111-111111111111',
      );
      expect(controller.selectedZones.map((z) => z.id).toList(), [
        '11111111-1111-4111-8111-111111111111',
      ]);
    });

    test('should match multiple regionIds preserving order', () async {
      repository.vehicleResult = Right(
        sampleVehicleProfile().copyWith(
          location: const PreferredLocation(
            zone: 'Kochi',
            regionId: '22222222-2222-4222-8222-222222222222',
            regionIds: [
              '22222222-2222-4222-8222-222222222222',
              '11111111-1111-4111-8111-111111111111',
            ],
          ),
        ),
      );

      await controller.load();

      expect(controller.selectedZones.map((z) => z.name).toList(), [
        'Kochi',
        'Trivandrum',
      ]);
    });

    test('should leave zone null when saved zone is not an office city',
        () async {
      repository.vehicleResult = Right(sampleVehicleProfile(nullFields: true));

      await controller.load();

      expect(controller.phase, ProfileLoadPhase.loaded);
      expect(controller.selectedZone, isNull);
      expect(controller.canSave, isFalse);
    });

    test('should flag zonesLoadFailed when regions datasource throws',
        () async {
      controller.dispose();
      controller = buildController(zones: _ThrowingZonesDataSource());

      await controller.load();

      expect(controller.phase, ProfileLoadPhase.loaded);
      expect(controller.zones, isEmpty);
      expect(controller.zonesLoadFailed, isTrue);
      expect(controller.selectedZone, isNull);
    });

    test('should map NetworkFailure to noInternet phase', () async {
      repository.vehicleResult = const Left(NetworkFailure());

      await controller.load();

      expect(controller.phase, ProfileLoadPhase.noInternet);
    });

    test('should map ServerFailure from capabilities to error phase', () async {
      repository.vehicleCapabilitiesResult = const Left(ServerFailure('boom'));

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
      expect(repository.vehicleCapabilitiesCalls, 1);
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

  group('VehicleProfileController save', () {
    test('should PUT location then PATCH capabilities when form is complete',
        () async {
      await controller.load();

      final error = await controller.save();

      expect(error, isNull);
      expect(repository.updateLocationCalls, 1);
      expect(repository.lastUpdatedZone, 'Kochi');
      expect(
        repository.lastUpdatedRegionId,
        '22222222-2222-4222-8222-222222222222',
      );
      expect(repository.lastUpdatedRegionIds, [
        '22222222-2222-4222-8222-222222222222',
      ]);
      expect(repository.updateVehicleCapabilitiesCalls, 1);
      expect(
        repository.lastUpdatedCapabilities?.vehicleTypes,
        contains(VehicleType.car),
      );
    });

    test('should short-circuit capabilities when location update fails',
        () async {
      await controller.load();
      repository.updateLocationResult =
          const Left(ValidationFailure('Selected region is invalid'));

      final error = await controller.save();

      expect(error, 'Selected region is invalid');
      expect(repository.updateLocationCalls, 1);
      expect(repository.updateVehicleCapabilitiesCalls, 0);
    });

    test('should return failure message when capabilities update fails',
        () async {
      await controller.load();
      repository.updateVehicleCapabilitiesResult =
          const Left(ConflictFailure('Driver is not ACTIVE'));

      final error = await controller.save();

      expect(error, 'Driver is not ACTIVE');
      expect(repository.updateLocationCalls, 1);
      expect(repository.updateVehicleCapabilitiesCalls, 1);
    });
  });
}

class _ThrowingZonesDataSource implements OfficeZonesDataSource {
  @override
  Future<List<HiredOfficeZone>> getOfficeZones() {
    throw Exception('regions unavailable');
  }
}
