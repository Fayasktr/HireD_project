import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';

/// Domain trip owned by a single driver.
class Trip {
  const Trip({
    required this.id,
    required this.code,
    required this.driverId,
    required this.status,
    required this.scheduledAt,
    required this.pickup,
    required this.destination,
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
  final TripLocation pickup;
  final TripLocation destination;
  final bool concernPending;
  final DateTime? startedAt;
  final DateTime? completedAt;

  /// Credited amount from the close/OTP API. Never calculated on device.
  final double? walletCreditAmount;

  Trip copyWith({
    TripStatus? status,
    bool? concernPending,
    DateTime? startedAt,
    DateTime? completedAt,
    double? walletCreditAmount,
  }) {
    return Trip(
      id: id,
      code: code,
      driverId: driverId,
      status: status ?? this.status,
      scheduledAt: scheduledAt,
      pickup: pickup,
      destination: destination,
      concernPending: concernPending ?? this.concernPending,
      startedAt: startedAt ?? this.startedAt,
      completedAt: completedAt ?? this.completedAt,
      walletCreditAmount: walletCreditAmount ?? this.walletCreditAmount,
    );
  }
}
