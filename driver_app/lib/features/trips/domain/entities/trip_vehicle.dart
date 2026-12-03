import 'package:driver_app/features/trips/domain/entities/trip_location.dart';

/// Vehicle assigned to a trip (GET /driver/trips `vehicle`).
class TripVehicle {
  const TripVehicle({
    required this.id,
    required this.makeAndModel,
    required this.registrationNumber,
    this.transmission = '',
    this.fuelType = '',
    this.vehicleType = '',
    this.automatic = false,
    this.isElectric = false,
  });

  final String id;
  final String makeAndModel;
  final String registrationNumber;
  final String transmission;
  final String fuelType;
  final String vehicleType;
  final bool automatic;
  final bool isElectric;

  String get label {
    final model = makeAndModel.trim();
    final reg = registrationNumber.trim();
    if (model.isEmpty) return reg;
    if (reg.isEmpty) return model;
    return '$model · $reg';
  }

  factory TripVehicle.fromJson(Map<String, dynamic> json) {
    return TripVehicle(
      id: json['id'] as String? ?? '',
      makeAndModel: json['makeAndModel'] as String? ?? '',
      registrationNumber: json['registrationNumber'] as String? ?? '',
      transmission: json['transmission'] as String? ?? '',
      fuelType: json['fuelType'] as String? ?? '',
      vehicleType: json['vehicleType'] as String? ?? '',
      automatic: json['automatic'] as bool? ?? false,
      isElectric: json['isElectric'] as bool? ?? false,
    );
  }
}

/// One routed leg from `vehicleChangeDetails.legs` (display data).
class TripVehicleChangeLeg {
  const TripVehicleChangeLeg({
    required this.legIndex,
    required this.role,
    required this.vehicle,
    required this.pickup,
    required this.destination,
    this.pickupAddress = '',
    this.dropAddress = '',
    this.routeShortLabel,
    this.distanceKm = 0,
    this.etaMinutes = 0,
  });

  final int legIndex;
  final String role;
  final TripVehicle? vehicle;
  final TripLocation pickup;
  final TripLocation destination;
  final String pickupAddress;
  final String dropAddress;
  final String? routeShortLabel;
  final double distanceKm;
  final int etaMinutes;

  String get routeLabel => routeShortLabel?.trim().isNotEmpty == true
      ? routeShortLabel!.trim()
      : '$pickupAddress → $dropAddress';
}
