import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/fuel_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/gear_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';

/// JSON model for `GET /driver/me/vehicle-capabilities`.
class DriverVehicleCapabilitiesModel {
  const DriverVehicleCapabilitiesModel({
    required this.vehicleTypes,
    required this.fuelTypes,
    required this.gearTypes,
  });

  final List<String> vehicleTypes;
  final List<String> fuelTypes;
  final List<String> gearTypes;

  factory DriverVehicleCapabilitiesModel.fromJson(Map<String, dynamic> json) {
    final data = _payload(json);
    return DriverVehicleCapabilitiesModel(
      vehicleTypes: _stringList(data['vehicleTypes']),
      fuelTypes: _stringList(data['fuelTypes']),
      gearTypes: _stringList(data['gearTypes']),
    );
  }

  DriverVehicleCapabilities toEntity() {
    return DriverVehicleCapabilities(
      vehicleTypes: vehicleTypes
          .map(VehicleType.fromApiValue)
          .whereType<VehicleType>()
          .toSet(),
      fuelTypes:
          fuelTypes.map(FuelType.fromApiValue).whereType<FuelType>().toSet(),
      gearTypes:
          gearTypes.map(GearType.fromApiValue).whereType<GearType>().toSet(),
    );
  }

  static Map<String, dynamic> _payload(Map<String, dynamic> json) {
    final data = json['data'];
    if (data is Map<String, dynamic>) return data;
    if (data is Map) return Map<String, dynamic>.from(data);
    return json;
  }

  static List<String> _stringList(Object? raw) {
    if (raw is! List) return const [];
    return raw
        .whereType<String>()
        .map((s) => s.trim())
        .where((s) => s.isNotEmpty)
        .toList(growable: false);
  }
}
