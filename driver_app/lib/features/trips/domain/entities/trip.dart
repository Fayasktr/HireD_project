import 'package:driver_app/features/trips/domain/entities/closure_progress.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/trip_b2c_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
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
    this.scheduledStartAt,
    this.scheduledEndAt,
    this.reportingAt,
    required this.pickup,
    required this.destination,
    this.startLocation,
    this.startedAt,
    this.completedAt,
    this.walletCreditAmount,
    this.scheduledLabel = '',
    this.isToday = false,
    this.pickupAddress = '',
    this.dropAddress = '',
    this.pickupShortName,
    this.dropShortName,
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
    this.workType,
    this.startOdometerReading,
    this.endOdometerReading,
    this.odometerDistanceKm,
    this.gpsDistanceKm,
    this.discrepancyPercent,
    this.payoutHoldStatus = TripPayoutHoldStatus.apiDefault,
    this.parentTripId,
    this.legIndex,
    this.legs = const [],
    this.startLockedFromApi,
    this.closureProgress,
  });

  /// Fallback unlock window before [scheduledAt] when API omits [startLockedFromApi].
  /// Keep aligned with backend `TRIP_START_UNLOCK_BUFFER_MS` (1 hour).
  static const Duration startUnlockBuffer = Duration(hours: 1);

  final String id;
  final String code;
  final String driverId;
  final TripStatus status;
  final DateTime scheduledAt;
  final DateTime? scheduledStartAt;
  final DateTime? scheduledEndAt;
  final DateTime? reportingAt;
  final TripLocation pickup;
  final TripLocation destination;

  /// Device GPS captured at trip start (null when unavailable / not yet started).
  final TripLocation? startLocation;
  final DateTime? startedAt;
  final DateTime? completedAt;

  /// Credited amount from the close/OTP API. Never calculated on device.
  final double? walletCreditAmount;

  final String scheduledLabel;
  final bool isToday;
  final String pickupAddress;
  final String dropAddress;

  /// Compact place name for list/card timelines (falls back to full address).
  final String? pickupShortName;
  final String? dropShortName;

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

  /// OTHER_WORKS job label from the source order (null for other categories).
  final String? workType;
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

  /// Server [startLocked] when present. Prefer this over local schedule math.
  final bool? startLockedFromApi;

  /// Persisted closure progress for resuming an ongoing trip after restart.
  final ClosureProgress? closureProgress;

  /// Short pickup label for compact cards.
  String get cardPickupLabel {
    final short = pickupShortName?.trim();
    if (short != null && short.isNotEmpty) return short;
    return pickupAddress;
  }

  /// Short drop label for compact cards.
  String get cardDropLabel {
    final short = dropShortName?.trim();
    if (short != null && short.isNotEmpty) return short;
    return dropAddress;
  }

  /// Single-line compact route when [routeShortLabel] is present.
  String? get cardRouteShortLabel {
    final label = routeShortLabel?.trim();
    if (label != null && label.isNotEmpty) return label;
    return null;
  }

  bool get isAssigned => status == TripStatus.assigned;
  bool get isOngoing => status == TripStatus.ongoing;
  bool get isClosed => status == TripStatus.closed;
  bool get isB2c => entityType == TripEntityType.b2c;

  /// UTC instant when the Start button becomes available (reporting time = 1h before start).
  DateTime get startUnlockAt =>
      reportingAt?.toUtc() ??
      (scheduledStartAt ?? scheduledAt).toUtc().subtract(startUnlockBuffer);

  /// Whether Start is still locked by the schedule buffer at [now].
  bool isStartLockedAt([DateTime? now]) {
    final clock = (now ?? DateTime.now()).toUtc();
    return clock.isBefore(startUnlockAt);
  }

  /// Prefer server [startLocked] when present; otherwise local schedule buffer.
  bool get startLocked {
    final fromApi = startLockedFromApi;
    if (fromApi != null) return fromApi;
    return isStartLockedAt();
  }

  bool get canStart => isAssigned && !startLocked;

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
    DateTime? startedAt,
    DateTime? completedAt,
    double? walletCreditAmount,
    String? scheduledLabel,
    bool? isToday,
    String? pickupAddress,
    String? dropAddress,
    String? pickupShortName,
    String? dropShortName,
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
    String? workType,
    bool clearWorkType = false,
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
    bool? startLockedFromApi,
    bool clearStartLockedFromApi = false,
    ClosureProgress? closureProgress,
    bool clearClosureProgress = false,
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
      startedAt: startedAt ?? this.startedAt,
      completedAt: completedAt ?? this.completedAt,
      walletCreditAmount: walletCreditAmount ?? this.walletCreditAmount,
      scheduledLabel: scheduledLabel ?? this.scheduledLabel,
      isToday: isToday ?? this.isToday,
      pickupAddress: pickupAddress ?? this.pickupAddress,
      dropAddress: dropAddress ?? this.dropAddress,
      pickupShortName: pickupShortName ?? this.pickupShortName,
      dropShortName: dropShortName ?? this.dropShortName,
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
      workType: clearWorkType ? null : (workType ?? this.workType),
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
      startLockedFromApi: clearStartLockedFromApi
          ? null
          : (startLockedFromApi ?? this.startLockedFromApi),
      closureProgress: clearClosureProgress
          ? null
          : (closureProgress ?? this.closureProgress),
    );
  }
}
