import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/trip_b2c_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_latest_concern.dart';
import 'package:driver_app/features/trips/domain/entities/trip_leg.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';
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
    this.startLocation,
    this.latestConcern,
    this.startedAt,
    this.completedAt,
    this.walletCreditAmount,
    this.scheduledLabel = '',
    this.isToday = false,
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
    this.hasCloseSelfie = false,
    this.entityType = TripEntityType.apiDefault,
    this.category = TripCategory.apiDefault,
    this.b2cType,
    this.otpRequired = true,
    this.customChecklistConfig,
    this.startOdometerReading,
    this.endOdometerReading,
    this.odometerDistanceKm,
    this.gpsDistanceKm,
    this.discrepancyPercent,
    this.payoutHoldStatus = TripPayoutHoldStatus.apiDefault,
    this.parentTripId,
    this.legIndex,
    this.legs = const [],
  });

  /// Start is unlocked this long before [scheduledAt] (client-side UX only).
  /// The server must still reject starts that are too early.
  static const Duration startUnlockBuffer = Duration(hours: 1);

  final String id;
  final String code;
  final String driverId;
  final TripStatus status;
  final DateTime scheduledAt;
  final TripLocation pickup;
  final TripLocation destination;

  /// Device GPS captured at trip start (null when unavailable / not yet started).
  final TripLocation? startLocation;
  final TripLatestConcern? latestConcern;
  final DateTime? startedAt;
  final DateTime? completedAt;

  /// Credited amount from the close/OTP API. Never calculated on device.
  final double? walletCreditAmount;

  final String scheduledLabel;
  final bool isToday;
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
  final bool hasCloseSelfie;

  /// Phase 2 classification.
  final TripEntityType entityType;
  final TripCategory category;
  final TripB2cType? b2cType;
  final bool otpRequired;
  final List<CustomChecklistConfigItem>? customChecklistConfig;
  final double? startOdometerReading;
  final double? endOdometerReading;
  final double? odometerDistanceKm;
  final double? gpsDistanceKm;
  final double? discrepancyPercent;
  final TripPayoutHoldStatus payoutHoldStatus;

  /// Self-referential Vehicle Change linkage (null for normal trips / parents).
  final String? parentTripId;
  final int? legIndex;

  /// Nested child legs on a Vehicle Change parent (empty for normal trips).
  final List<TripLeg> legs;

  bool get isAssigned => status == TripStatus.assigned;
  bool get isOngoing => status == TripStatus.ongoing;
  bool get isClosed => status == TripStatus.closed;
  bool get isB2c => entityType == TripEntityType.b2c;

  /// UTC instant when the Start button becomes available.
  DateTime get startUnlockAt =>
      scheduledAt.toUtc().subtract(startUnlockBuffer);

  /// Whether Start is still locked by the schedule buffer at [now].
  bool isStartLockedAt([DateTime? now]) {
    final clock = (now ?? DateTime.now()).toUtc();
    return clock.isBefore(startUnlockAt);
  }

  /// Schedule lock derived from [scheduledAt] (1 hour before start).
  bool get startLocked => isStartLockedAt();

  bool get canStart => isAssigned && !startLocked;

  /// Pre-trip concern while Assigned — independent of the start buffer.
  bool get canRaisePreTripConcern =>
      isAssigned && !concernPending && !concernApproved;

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
    TripLocation? startLocation,
    bool clearStartLocation = false,
    TripLatestConcern? latestConcern,
    bool clearLatestConcern = false,
    DateTime? startedAt,
    DateTime? completedAt,
    double? walletCreditAmount,
    String? scheduledLabel,
    bool? isToday,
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
    bool? hasCloseSelfie,
    TripEntityType? entityType,
    TripCategory? category,
    TripB2cType? b2cType,
    bool clearB2cType = false,
    bool? otpRequired,
    List<CustomChecklistConfigItem>? customChecklistConfig,
    bool clearCustomChecklistConfig = false,
    double? startOdometerReading,
    double? endOdometerReading,
    double? odometerDistanceKm,
    double? gpsDistanceKm,
    double? discrepancyPercent,
    TripPayoutHoldStatus? payoutHoldStatus,
    String? parentTripId,
    bool clearParentTripId = false,
    int? legIndex,
    bool clearLegIndex = false,
    List<TripLeg>? legs,
  }) {
    return Trip(
      id: id,
      code: code,
      driverId: driverId,
      status: status ?? this.status,
      scheduledAt: scheduledAt,
      pickup: pickup,
      destination: destination,
      startLocation: clearStartLocation
          ? null
          : (startLocation ?? this.startLocation),
      latestConcern: clearLatestConcern
          ? null
          : (latestConcern ?? this.latestConcern),
      startedAt: startedAt ?? this.startedAt,
      completedAt: completedAt ?? this.completedAt,
      walletCreditAmount: walletCreditAmount ?? this.walletCreditAmount,
      scheduledLabel: scheduledLabel ?? this.scheduledLabel,
      isToday: isToday ?? this.isToday,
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
      hasCloseSelfie: hasCloseSelfie ?? this.hasCloseSelfie,
      entityType: entityType ?? this.entityType,
      category: category ?? this.category,
      b2cType: clearB2cType ? null : (b2cType ?? this.b2cType),
      otpRequired: otpRequired ?? this.otpRequired,
      customChecklistConfig: clearCustomChecklistConfig
          ? null
          : (customChecklistConfig ?? this.customChecklistConfig),
      startOdometerReading: startOdometerReading ?? this.startOdometerReading,
      endOdometerReading: endOdometerReading ?? this.endOdometerReading,
      odometerDistanceKm: odometerDistanceKm ?? this.odometerDistanceKm,
      gpsDistanceKm: gpsDistanceKm ?? this.gpsDistanceKm,
      discrepancyPercent: discrepancyPercent ?? this.discrepancyPercent,
      payoutHoldStatus: payoutHoldStatus ?? this.payoutHoldStatus,
      parentTripId:
          clearParentTripId ? null : (parentTripId ?? this.parentTripId),
      legIndex: clearLegIndex ? null : (legIndex ?? this.legIndex),
      legs: legs ?? this.legs,
    );
  }
}
