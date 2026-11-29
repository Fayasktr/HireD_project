import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';

/// One vehicle leg under a Vehicle Change parent trip.
class TripLeg {
  const TripLeg({
    required this.id,
    required this.code,
    required this.legIndex,
    required this.status,
    required this.pickup,
    required this.destination,
    this.pickupAddress = '',
    this.dropAddress = '',
    this.pickupShortName,
    this.dropShortName,
    this.vehicleNeeded = '',
    this.distanceKm = 0,
    this.etaMinutes = 0,
    this.routeShortLabel,
    this.startedAt,
    this.completedAt,
    this.otpRequired = true,
    this.hasExpenses = false,
    this.expensesTotal = 0,
  });

  final String id;
  final String code;
  final int legIndex;
  final TripStatus status;
  final TripLocation pickup;
  final TripLocation destination;
  final String pickupAddress;
  final String dropAddress;
  final String? pickupShortName;
  final String? dropShortName;
  final String vehicleNeeded;
  final double distanceKm;
  final int etaMinutes;
  final String? routeShortLabel;
  final DateTime? startedAt;
  final DateTime? completedAt;
  final bool otpRequired;
  final bool hasExpenses;
  final double expensesTotal;

  String get cardPickupLabel {
    final short = pickupShortName?.trim();
    if (short != null && short.isNotEmpty) return short;
    return pickupAddress;
  }

  String get cardDropLabel {
    final short = dropShortName?.trim();
    if (short != null && short.isNotEmpty) return short;
    return dropAddress;
  }

  bool get isAssigned => status == TripStatus.assigned;
  bool get isOngoing => status == TripStatus.ongoing;
  bool get isClosed => status == TripStatus.closed;

  TripLeg copyWith({
    TripStatus? status,
    DateTime? startedAt,
    DateTime? completedAt,
    bool? hasExpenses,
    double? expensesTotal,
  }) {
    return TripLeg(
      id: id,
      code: code,
      legIndex: legIndex,
      status: status ?? this.status,
      pickup: pickup,
      destination: destination,
      pickupAddress: pickupAddress,
      dropAddress: dropAddress,
      pickupShortName: pickupShortName,
      dropShortName: dropShortName,
      vehicleNeeded: vehicleNeeded,
      distanceKm: distanceKm,
      etaMinutes: etaMinutes,
      routeShortLabel: routeShortLabel,
      startedAt: startedAt ?? this.startedAt,
      completedAt: completedAt ?? this.completedAt,
      otpRequired: otpRequired,
      hasExpenses: hasExpenses ?? this.hasExpenses,
      expensesTotal: expensesTotal ?? this.expensesTotal,
    );
  }
}
