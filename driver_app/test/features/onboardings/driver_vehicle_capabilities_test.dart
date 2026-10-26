import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/fuel_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/gear_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('DriverVehicleCapabilities.isComplete', () {
    test('is false when no vehicle types are selected', () {
      expect(
        const DriverVehicleCapabilities(
          vehicleTypes: {},
          fuelTypes: {FuelType.fuel},
          gearTypes: {GearType.automatic},
        ).isComplete,
        isFalse,
      );
    });

    test('is false when Car is selected without fuel or gear', () {
      expect(
        const DriverVehicleCapabilities(
          vehicleTypes: {VehicleType.car},
          fuelTypes: {},
          gearTypes: {GearType.manual},
        ).isComplete,
        isFalse,
      );
      expect(
        const DriverVehicleCapabilities(
          vehicleTypes: {VehicleType.car, VehicleType.van},
          fuelTypes: {FuelType.electric},
          gearTypes: {},
        ).isComplete,
        isFalse,
      );
    });

    test('is true for non-car selections without fuel or gear', () {
      expect(
        const DriverVehicleCapabilities(
          vehicleTypes: {VehicleType.van, VehicleType.pickup},
          fuelTypes: {},
          gearTypes: {},
        ).isComplete,
        isTrue,
      );
    });

    test('is true when Car has fuel and gear selections', () {
      expect(
        const DriverVehicleCapabilities(
          vehicleTypes: {VehicleType.car, VehicleType.pickup},
          fuelTypes: {FuelType.electric, FuelType.fuel},
          gearTypes: {GearType.manual},
        ).isComplete,
        isTrue,
      );
    });
  });

  group('DriverVehicleCapabilities api value lists', () {
    test('maps selected enums to API string arrays', () {
      const capabilities = DriverVehicleCapabilities(
        vehicleTypes: {VehicleType.car, VehicleType.lorry},
        fuelTypes: {FuelType.electric},
        gearTypes: {GearType.automatic, GearType.manual},
      );

      expect(capabilities.vehicleTypeApiValues, containsAll(['CAR', 'LORRY']));
      expect(capabilities.fuelTypeApiValues, ['ELECTRIC']);
      expect(
        capabilities.gearTypeApiValues,
        containsAll(['AUTOMATIC', 'MANUAL']),
      );
    });

    test('defaults fuel and gear for non-car selections', () {
      const capabilities = DriverVehicleCapabilities(
        vehicleTypes: {VehicleType.van},
        fuelTypes: {},
        gearTypes: {},
      );

      expect(capabilities.fuelTypeApiValues, ['FUEL']);
      expect(capabilities.gearTypeApiValues, ['MANUAL']);
    });
  });
}
