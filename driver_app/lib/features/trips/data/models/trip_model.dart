import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';

/// Data-layer trip DTO (API / dummy JSON shape).
class TripModel {
  const TripModel({
    required this.id,
    required this.code,
    required this.driverId,
    required this.status,
    required this.scheduledAt,
    required this.pickupLat,
    required this.pickupLng,
    required this.dropLat,
    required this.dropLng,
    required this.scheduledLabel,
    required this.isToday,
    required this.startLocked,
    required this.pickupAddress,
    required this.dropAddress,
    required this.company,
    required this.vehicleNeeded,
    required this.distanceKm,
    required this.etaMinutes,
    required this.contactName,
    required this.contactPhone,
    required this.contactCompanyLabel,
    this.notes,
    this.routeShortLabel,
    this.concernPending = false,
    this.startedAt,
    this.completedAt,
    this.walletCreditAmount,
  });

  final String id;
  final String code;
  final String driverId;
  final TripStatus status;
  final DateTime scheduledAt;
  final double pickupLat;
  final double pickupLng;
  final double dropLat;
  final double dropLng;
  final String scheduledLabel;
  final bool isToday;
  final bool startLocked;
  final String pickupAddress;
  final String dropAddress;
  final String company;
  final String vehicleNeeded;
  final double distanceKm;
  final int etaMinutes;
  final String contactName;
  final String contactPhone;
  final String contactCompanyLabel;
  final String? notes;
  final String? routeShortLabel;
  final bool concernPending;
  final DateTime? startedAt;
  final DateTime? completedAt;
  final double? walletCreditAmount;

  Trip toEntity() {
    return Trip(
      id: id,
      code: code,
      driverId: driverId,
      status: status,
      scheduledAt: scheduledAt,
      pickup: TripLocation(latitude: pickupLat, longitude: pickupLng),
      destination: TripLocation(latitude: dropLat, longitude: dropLng),
      concernPending: concernPending,
      startedAt: startedAt,
      completedAt: completedAt,
      walletCreditAmount: walletCreditAmount,
      scheduledLabel: scheduledLabel,
      isToday: isToday,
      startLocked: startLocked,
      pickupAddress: pickupAddress,
      dropAddress: dropAddress,
      company: company,
      vehicleNeeded: vehicleNeeded,
      distanceKm: distanceKm,
      etaMinutes: etaMinutes,
      contactName: contactName,
      contactPhone: contactPhone,
      contactCompanyLabel: contactCompanyLabel,
      notes: notes,
      routeShortLabel: routeShortLabel,
    );
  }

  TripModel copyWith({
    TripStatus? status,
    bool? concernPending,
    DateTime? startedAt,
    DateTime? completedAt,
    double? walletCreditAmount,
  }) {
    return TripModel(
      id: id,
      code: code,
      driverId: driverId,
      status: status ?? this.status,
      scheduledAt: scheduledAt,
      pickupLat: pickupLat,
      pickupLng: pickupLng,
      dropLat: dropLat,
      dropLng: dropLng,
      scheduledLabel: scheduledLabel,
      isToday: isToday,
      startLocked: startLocked,
      pickupAddress: pickupAddress,
      dropAddress: dropAddress,
      company: company,
      vehicleNeeded: vehicleNeeded,
      distanceKm: distanceKm,
      etaMinutes: etaMinutes,
      contactName: contactName,
      contactPhone: contactPhone,
      contactCompanyLabel: contactCompanyLabel,
      notes: notes,
      routeShortLabel: routeShortLabel,
      concernPending: concernPending ?? this.concernPending,
      startedAt: startedAt ?? this.startedAt,
      completedAt: completedAt ?? this.completedAt,
      walletCreditAmount: walletCreditAmount ?? this.walletCreditAmount,
    );
  }
}
