import 'package:driver_app/features/onboardings/domain/entities/fuel_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/gear_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';

/// What the driver can drive — sent to `PUT /driver-onboarding/profile/vehicle`.
class DriverVehicleCapabilities {
  const DriverVehicleCapabilities({
    required this.vehicleTypes,
    required this.fuelTypes,
    required this.gearTypes,
  });

  final Set<VehicleType> vehicleTypes;
  final Set<FuelType> fuelTypes;
  final Set<GearType> gearTypes;

  /// Fuel / gear UI only applies when Car is among the selections.
  bool get includesCar => vehicleTypes.contains(VehicleType.car);

  /// Continue is allowed once vehicle types are chosen; fuel/gear are required
  /// only when [includesCar] (other types default to fuel + manual for the API).
  bool get isComplete {
    if (vehicleTypes.isEmpty) return false;
    if (!includesCar) return true;
    return fuelTypes.isNotEmpty && gearTypes.isNotEmpty;
  }

  /// Fuel values for the API — non-car selections default to petrol/diesel.
  Set<FuelType> get resolvedFuelTypes => includesCar
      ? fuelTypes
      : (fuelTypes.isEmpty ? const {FuelType.fuel} : fuelTypes);

  /// Gear values for the API — non-car selections default to manual.
  Set<GearType> get resolvedGearTypes => includesCar
      ? gearTypes
      : (gearTypes.isEmpty ? const {GearType.manual} : gearTypes);

  List<String> get vehicleTypeApiValues =>
      vehicleTypes.map((t) => t.apiValue).toList(growable: false);

  List<String> get fuelTypeApiValues =>
      resolvedFuelTypes.map((t) => t.apiValue).toList(growable: false);

  List<String> get gearTypeApiValues =>
      resolvedGearTypes.map((t) => t.apiValue).toList(growable: false);
}
