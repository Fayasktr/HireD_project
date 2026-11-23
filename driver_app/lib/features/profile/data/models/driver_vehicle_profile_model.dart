import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:driver_app/features/profile/domain/entities/driver_vehicle_profile.dart';
import 'package:driver_app/features/profile/domain/entities/preferred_location.dart';
import 'package:driver_app/features/profile/domain/entities/profile_vehicle.dart';

class DriverVehicleProfileModel {
  const DriverVehicleProfileModel({
    required this.location,
    required this.vehicle,
  });

  final PreferredLocation location;
  final ProfileVehicle vehicle;

  factory DriverVehicleProfileModel.fromJson(Map<String, dynamic> json) {
    final data = _payload(json);
    final locationJson = data['location'];
    final vehicleJson = data['vehicle'];

    return DriverVehicleProfileModel(
      location: _parseLocation(
        locationJson is Map<String, dynamic> ? locationJson : null,
      ),
      vehicle: _parseVehicle(
        vehicleJson is Map<String, dynamic> ? vehicleJson : null,
      ),
    );
  }

  DriverVehicleProfile toEntity() {
    return DriverVehicleProfile(
      location: location,
      vehicle: vehicle,
    );
  }

  static PreferredLocation _parseLocation(Map<String, dynamic>? json) {
    if (json == null) return const PreferredLocation();
    final regionId = json['regionId'] as String?;
    final regionIds = _parseRegionIds(json['regionIds'], regionId);
    return PreferredLocation(
      zone: json['zone'] as String?,
      regionId: regionId,
      regionIds: regionIds,
      pincode: json['pincode'] as String?,
      locality: json['locality'] as String?,
    );
  }

  static List<String> _parseRegionIds(Object? raw, String? regionId) {
    final ids = <String>[];
    if (raw is List) {
      for (final item in raw) {
        if (item is! String) continue;
        final trimmed = item.trim();
        if (trimmed.isEmpty || ids.contains(trimmed)) continue;
        ids.add(trimmed);
      }
    }
    final primary = regionId?.trim();
    if (primary != null && primary.isNotEmpty && !ids.contains(primary)) {
      ids.insert(0, primary);
    }
    return ids;
  }

  static ProfileVehicle _parseVehicle(Map<String, dynamic>? json) {
    if (json == null) return const ProfileVehicle();
    return ProfileVehicle(
      vehicleType: _parseVehicleType(json['vehicleType'] as String?),
      vehicleNumber: json['vehicleNumber'] as String?,
      vehicleModel: json['vehicleModel'] as String?,
    );
  }

  static VehicleType? _parseVehicleType(String? raw) {
    if (raw == null || raw.isEmpty) return null;
    final value = raw.toUpperCase();
    for (final type in VehicleType.values) {
      if (type.apiValue == value) return type;
    }
    return null;
  }

  static Map<String, dynamic> _payload(Map<String, dynamic> json) {
    final data = json['data'];
    if (data is Map<String, dynamic>) return data;
    return json;
  }
}
