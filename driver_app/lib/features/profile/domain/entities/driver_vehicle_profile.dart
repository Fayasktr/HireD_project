import 'package:driver_app/features/profile/domain/entities/preferred_location.dart';
import 'package:driver_app/features/profile/domain/entities/profile_vehicle.dart';

/// Aggregate from `GET /driver/me/vehicle` (vehicle + preferred location).
class DriverVehicleProfile {
  const DriverVehicleProfile({
    required this.location,
    required this.vehicle,
  });

  final PreferredLocation location;
  final ProfileVehicle vehicle;

  DriverVehicleProfile copyWith({
    PreferredLocation? location,
    ProfileVehicle? vehicle,
  }) {
    return DriverVehicleProfile(
      location: location ?? this.location,
      vehicle: vehicle ?? this.vehicle,
    );
  }
}
