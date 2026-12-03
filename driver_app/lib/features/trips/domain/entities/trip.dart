import 'package:driver_app/features/trips/domain/entities/closure_progress.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/trip_b2c_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_leg.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';
import 'package:driver_app/features/trips/domain/entities/trip_saved_expense.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/entities/trip_vehicle.dart';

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
    this.contactEmail = '',
    this.contactCompanyLabel = '',
    this.notes,
    this.routeShortLabel,
    this.hasCloseSelfie = false,
    this.entityType = TripEntityType.apiDefault,
    this.category = TripCategory.apiDefault,
    this.b2cType,
    this.otpRequired = true,
    this.customChecklistConfig,
    this.customChecklistItems = const [],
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
    this.vehicle,
    this.secondaryVehicle,
    this.vehicleChangeLegs = const [],
    this.savedExpenses = const [],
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
  final String contactEmail;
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

  /// Saved OTHER_WORKS answers from the API (empty when none saved yet).
  final List<CustomChecklistItemCompletion> customChecklistItems;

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

  /// Assigned vehicles from the API (null when not provided).
  final TripVehicle? vehicle;
  final TripVehicle? secondaryVehicle;

  /// Routed legs from `vehicleChangeDetails.legs` (display data).
  final List<TripVehicleChangeLeg> vehicleChangeLegs;

  /// Expense rows already saved on the server for this trip.
  final List<TripSavedExpense> savedExpenses;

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

  /// Saved answer for a configured checklist step (by id, else label).
  CustomChecklistItemCompletion? savedChecklistAnswer(
    CustomChecklistConfigItem item,
  ) {
    for (final saved in customChecklistItems) {
      if (item.id.isNotEmpty && saved.id == item.id) return saved;
    }
    for (final saved in customChecklistItems) {
      if (saved.label == item.label) return saved;
    }
    return null;
  }

  /// Required OTHER_WORKS steps without a valid saved answer.
  List<CustomChecklistConfigItem> get missingRequiredChecklistItems {
    final config = customChecklistConfig ?? const [];
    return [
      for (final item in config)
        if (item.required && !(savedChecklistAnswer(item)?.completed ?? false))
          item,
    ];
  }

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
    String? contactEmail,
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
    List<CustomChecklistItemCompletion>? customChecklistItems,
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
    TripVehicle? vehicle,
    TripVehicle? secondaryVehicle,
    List<TripVehicleChangeLeg>? vehicleChangeLegs,
    List<TripSavedExpense>? savedExpenses,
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
      contactEmail: contactEmail ?? this.contactEmail,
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
      customChecklistItems: customChecklistItems ?? this.customChecklistItems,
      workType: clearWorkType ? null : (workType ?? this.workType),
      startOdometerReading: startOdometerReading ?? this.startOdometerReading,
      endOdometerReading: endOdometerReading ?? this.endOdometerReading,
      odometerDistanceKm: odometerDistanceKm ?? this.odometerDistanceKm,
      gpsDistanceKm: gpsDistanceKm ?? this.gpsDistanceKm,
      discrepancyPercent: discrepancyPercent ?? this.discrepancyPercent,
      payoutHoldStatus: payoutHoldStatus ?? this.payoutHoldStatus,
      parentTripId: clearParentTripId
          ? null
          : (parentTripId ?? this.parentTripId),
      legIndex: clearLegIndex ? null : (legIndex ?? this.legIndex),
      legs: legs ?? this.legs,
      startLockedFromApi: clearStartLockedFromApi
          ? null
          : (startLockedFromApi ?? this.startLockedFromApi),
      closureProgress: clearClosureProgress
          ? null
          : (closureProgress ?? this.closureProgress),
      vehicle: vehicle ?? this.vehicle,
      secondaryVehicle: secondaryVehicle ?? this.secondaryVehicle,
      vehicleChangeLegs: vehicleChangeLegs ?? this.vehicleChangeLegs,
      savedExpenses: savedExpenses ?? this.savedExpenses,
    );
  }
}
