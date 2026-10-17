import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';

/// Saved vehicle details from `GET /driver/me/vehicle`.
///
/// Every field may be null until saved during onboarding.
class ProfileVehicle {
  const ProfileVehicle({
    this.vehicleType,
    this.vehicleNumber,
    this.vehicleModel,
  });

  final VehicleType? vehicleType;
  final String? vehicleNumber;
  final String? vehicleModel;
}
