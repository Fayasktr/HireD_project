import 'package:driver_app/features/trips/domain/entities/trip_latest_concern.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';

/// Domain trip owned by a single driver.
///
/// Display fields (addresses, labels, contact) come from the remote API
/// payload — they are not invented in the presentation layer.
class Trip {
  const Trip({
    required this.id,
    required this.code,
    required this.driverId,
    required this.status,
    required this.scheduledAt,
    required this.pickup,
    required this.destination,
    this.latestConcern,
    this.startedAt,
    this.completedAt,
    this.walletCreditAmount,
    this.scheduledLabel = '',
    this.isToday = false,
    this.startLocked = false,
    this.pickupAddress = '',
    this.dropAddress = '',
    this.company = '',
    this.vehicleNeeded = '',
    this.distanceKm = 0,
    this.etaMinutes = 0,
    this.contactName = '',
    this.contactPhone = '',
    this.contactCompanyLabel = '',
    this.notes,
    this.routeShortLabel,
  });

  final String id;
  final String code;
  final String driverId;
  final TripStatus status;
  final DateTime scheduledAt;
  final TripLocation pickup;
  final TripLocation destination;
  final TripLatestConcern? latestConcern;
  final DateTime? startedAt;
  final DateTime? completedAt;

  /// Credited amount from the close/OTP API. Never calculated on device.
  final double? walletCreditAmount;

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

  bool get isAssigned => status == TripStatus.assigned;
  bool get isOngoing => status == TripStatus.ongoing;
  bool get isClosed => status == TripStatus.closed;
  bool get canStart => isAssigned && !startLocked;

  /// True while the latest concern awaits admin review.
  bool get concernPending => latestConcern?.isPendingReview ?? false;

  /// True when ops approved the latest concern — trip actions are blocked in UI.
  bool get concernApproved => latestConcern?.isApproved ?? false;

  /// True when ops rejected the latest concern.
  bool get concernRejected => latestConcern?.isRejected ?? false;

  String get contactInitials {
    final parts = contactName.trim().split(RegExp(r'\s+'));
    if (parts.isEmpty || parts.first.isEmpty) return '?';
    if (parts.length == 1) return parts.first.substring(0, 1).toUpperCase();
    return '${parts.first[0]}${parts.last[0]}'.toUpperCase();
  }

  Trip copyWith({
    TripStatus? status,
    TripLatestConcern? latestConcern,
    bool clearLatestConcern = false,
    DateTime? startedAt,
    DateTime? completedAt,
    double? walletCreditAmount,
    String? scheduledLabel,
    bool? isToday,
    bool? startLocked,
    String? pickupAddress,
    String? dropAddress,
    String? company,
    String? vehicleNeeded,
    double? distanceKm,
    int? etaMinutes,
    String? contactName,
    String? contactPhone,
    String? contactCompanyLabel,
    String? notes,
    String? routeShortLabel,
  }) {
    return Trip(
      id: id,
      code: code,
      driverId: driverId,
      status: status ?? this.status,
      scheduledAt: scheduledAt,
      pickup: pickup,
      destination: destination,
      latestConcern: clearLatestConcern
          ? null
          : (latestConcern ?? this.latestConcern),
      startedAt: startedAt ?? this.startedAt,
      completedAt: completedAt ?? this.completedAt,
      walletCreditAmount: walletCreditAmount ?? this.walletCreditAmount,
      scheduledLabel: scheduledLabel ?? this.scheduledLabel,
      isToday: isToday ?? this.isToday,
      startLocked: startLocked ?? this.startLocked,
      pickupAddress: pickupAddress ?? this.pickupAddress,
      dropAddress: dropAddress ?? this.dropAddress,
      company: company ?? this.company,
      vehicleNeeded: vehicleNeeded ?? this.vehicleNeeded,
      distanceKm: distanceKm ?? this.distanceKm,
      etaMinutes: etaMinutes ?? this.etaMinutes,
      contactName: contactName ?? this.contactName,
      contactPhone: contactPhone ?? this.contactPhone,
      contactCompanyLabel: contactCompanyLabel ?? this.contactCompanyLabel,
      notes: notes ?? this.notes,
      routeShortLabel: routeShortLabel ?? this.routeShortLabel,
    );
  }
}
