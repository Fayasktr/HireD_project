import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';

/// Payload for `PUT /driver-onboarding/profile/vehicle`.
class VehicleDetails {
  const VehicleDetails({
    required this.vehicleType,
    required this.vehicleNumber,
    this.vehicleModel,
  });

  final VehicleType vehicleType;
  final String vehicleNumber;
  final String? vehicleModel;
}
