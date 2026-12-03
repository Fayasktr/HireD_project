import 'package:driver_app/features/trips/domain/entities/closure_progress.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_b2c_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_leg.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';
import 'package:driver_app/features/trips/domain/entities/trip_saved_expense.dart';
import 'package:driver_app/features/trips/domain/entities/trip_vehicle.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';

/// Data-layer trip DTO (API / dummy JSON shape).
///
/// Legacy `latestConcern` / `concernPending` keys in list payloads are ignored —
/// raise-concern UI is removed; history still maps issue types separately.
class TripModel {
  const TripModel({
    required this.id,
    required this.code,
    required this.driverId,
    required this.status,
    required this.scheduledAt,
    this.scheduledStartAt,
    this.scheduledEndAt,
    this.reportingAt,
    required this.pickupLat,
    required this.pickupLng,
    required this.dropLat,
    required this.dropLng,
    this.startLat,
    this.startLng,
    required this.scheduledLabel,
    required this.isToday,
    required this.pickupAddress,
    required this.dropAddress,
    this.pickupShortName,
    this.dropShortName,
    required this.company,
    required this.vehicleNeeded,
    required this.distanceKm,
    required this.etaMinutes,
    required this.contactName,
    required this.contactPhone,
    this.contactEmail = '',
    required this.contactCompanyLabel,
    this.notes,
    this.routeShortLabel,
    this.startedAt,
    this.completedAt,
    this.walletCreditAmount,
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

  final String id;
  final String code;
  final String driverId;
  final TripStatus status;
  final DateTime scheduledAt;
  final DateTime? scheduledStartAt;
  final DateTime? scheduledEndAt;
  final DateTime? reportingAt;
  final double pickupLat;
  final double pickupLng;
  final double dropLat;
  final double dropLng;
  final double? startLat;
  final double? startLng;
  final String scheduledLabel;
  final bool isToday;
  final String pickupAddress;
  final String dropAddress;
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
  final DateTime? startedAt;
  final DateTime? completedAt;
  final double? walletCreditAmount;
  final bool hasCloseSelfie;
  final TripEntityType entityType;
  final TripCategory category;
  final TripB2cType? b2cType;
  final bool otpRequired;
  final List<CustomChecklistConfigItem>? customChecklistConfig;
  final List<CustomChecklistItemCompletion> customChecklistItems;
  final String? workType;
  final double? startOdometerReading;
  final double? endOdometerReading;
  final double? odometerDistanceKm;
  final double? gpsDistanceKm;
  final double? discrepancyPercent;
  final TripPayoutHoldStatus payoutHoldStatus;
  final String? parentTripId;
  final int? legIndex;
  final List<TripLeg> legs;
  final bool? startLockedFromApi;
  final ClosureProgress? closureProgress;
  final TripVehicle? vehicle;
  final TripVehicle? secondaryVehicle;
  final List<TripVehicleChangeLeg> vehicleChangeLegs;
  final List<TripSavedExpense> savedExpenses;

  factory TripModel.fromJson(Map<String, dynamic> json) {
    final pickup = _coord(json['pickup']);
    final destination = _coord(json['destination']);
    final start = _optionalCoord(json['startLocation']);

    return TripModel(
      id: json['id'] as String? ?? '',
      code: json['code'] as String? ?? '',
      driverId: json['driverId'] as String? ?? '',
      status: _statusFromApi(json['status'] as String?),
      scheduledAt: _parseDate(json['scheduledAt']) ?? DateTime.now().toUtc(),
      scheduledStartAt: _parseDate(json['scheduledStartAt']),
      scheduledEndAt: _parseDate(json['scheduledEndAt']),
      reportingAt: _parseDate(json['reportingAt']),
      pickupLat: pickup.$1,
      pickupLng: pickup.$2,
      dropLat: destination.$1,
      dropLng: destination.$2,
      startLat: start?.$1,
      startLng: start?.$2,
      scheduledLabel: json['scheduledLabel'] as String? ?? '',
      isToday: json['isToday'] as bool? ?? false,
      pickupAddress: json['pickupAddress'] as String? ?? '',
      dropAddress: json['dropAddress'] as String? ?? '',
      pickupShortName: json['pickupShortName'] as String?,
      dropShortName: json['dropShortName'] as String?,
      company: json['company'] as String? ?? '',
      vehicleNeeded: json['vehicleNeeded'] as String? ?? '',
      distanceKm: _asDouble(json['distanceKm']) ?? 0,
      etaMinutes: _asInt(json['etaMinutes']) ?? 0,
      contactName: json['contactName'] as String? ?? '',
      contactPhone: json['contactPhone'] as String? ?? '',
      contactEmail: json['contactEmail'] as String? ?? '',
      contactCompanyLabel: json['contactCompanyLabel'] as String? ?? '',
      notes: json['notes'] as String?,
      routeShortLabel: json['routeShortLabel'] as String?,
      startedAt: _parseDate(json['startedAt']),
      completedAt: _parseDate(json['completedAt']),
      walletCreditAmount: _asDouble(json['walletCreditAmount']),
      hasCloseSelfie: json['hasCloseSelfie'] as bool? ?? false,
      entityType: TripEntityType.fromApi(json['entityType'] as String?),
      category: TripCategory.fromApi(json['category'] as String?),
      b2cType: TripB2cType.fromApi(json['b2cType'] as String?),
      otpRequired: json['otpRequired'] as bool? ?? true,
      customChecklistConfig: _checklistConfig(json['customChecklistConfig']),
      customChecklistItems: _checklistItems(json['customChecklistItems']),
      workType: json['workType'] as String?,
      startOdometerReading: _asDouble(json['startOdometerReading']),
      endOdometerReading: _asDouble(json['endOdometerReading']),
      odometerDistanceKm: _asDouble(json['odometerDistanceKm']),
      gpsDistanceKm: _asDouble(json['gpsDistanceKm']),
      discrepancyPercent: _asDouble(json['discrepancyPercent']),
      payoutHoldStatus: TripPayoutHoldStatus.fromApi(
        json['payoutHoldStatus'] as String?,
      ),
      parentTripId: json['parentTripId'] as String?,
      legIndex: _asInt(json['legIndex']),
      legs: _legsFromJson(json['legs']),
      startLockedFromApi: json['startLocked'] as bool?,
      closureProgress: _closureProgress(json['closureProgress']),
      vehicle: _vehicle(json['vehicle']),
      secondaryVehicle: _vehicle(json['secondaryVehicle']),
      vehicleChangeLegs: _vehicleChangeLegs(json['vehicleChangeDetails']),
      savedExpenses: _savedExpenses(json['expenses']),
    );
  }

  static TripVehicle? _vehicle(Object? raw) {
    if (raw is! Map) return null;
    return TripVehicle.fromJson(Map<String, dynamic>.from(raw));
  }

  static List<TripVehicleChangeLeg> _vehicleChangeLegs(Object? raw) {
    if (raw is! Map) return const [];
    final legs = raw['legs'];
    if (legs is! List) return const [];
    return legs
        .whereType<Map>()
        .map((e) {
          final map = Map<String, dynamic>.from(e);
          final pickup = _coord(map['pickup']);
          final destination = _coord(map['destination']);
          return TripVehicleChangeLeg(
            legIndex: _asInt(map['leg']) ?? 0,
            role: map['role'] as String? ?? '',
            vehicle: _vehicle(map['vehicle']),
            pickup: TripLocation(latitude: pickup.$1, longitude: pickup.$2),
            destination: TripLocation(
              latitude: destination.$1,
              longitude: destination.$2,
            ),
            pickupAddress: map['pickupAddress'] as String? ?? '',
            dropAddress: map['dropAddress'] as String? ?? '',
            routeShortLabel: map['routeShortLabel'] as String?,
            distanceKm: _asDouble(map['distanceKm']) ?? 0,
            etaMinutes: _asInt(map['etaMinutes']) ?? 0,
          );
        })
        .toList(growable: false);
  }

  static List<TripSavedExpense> _savedExpenses(Object? raw) {
    if (raw is! List) return const [];
    return raw
        .whereType<Map>()
        .map((e) => TripSavedExpense.fromJson(Map<String, dynamic>.from(e)))
        .toList(growable: false);
  }

  static ClosureProgress? _closureProgress(Object? raw) {
    if (raw is! Map) return null;
    return ClosureProgress.fromJson(Map<String, dynamic>.from(raw));
  }

  static List<TripLeg> _legsFromJson(Object? raw) {
    if (raw is! List) return const [];
    return raw
        .whereType<Map>()
        .map((e) {
          final map = Map<String, dynamic>.from(e);
          final pickup = _coord(map['pickup']);
          final destination = _coord(map['destination']);
          return TripLeg(
            id: map['id'] as String? ?? '',
            code: map['code'] as String? ?? '',
            legIndex: _asInt(map['legIndex']) ?? 0,
            status: _statusFromApi(map['status'] as String?),
            pickup: TripLocation(latitude: pickup.$1, longitude: pickup.$2),
            destination: TripLocation(
              latitude: destination.$1,
              longitude: destination.$2,
            ),
            pickupAddress: map['pickupAddress'] as String? ?? '',
            dropAddress: map['dropAddress'] as String? ?? '',
            pickupShortName: map['pickupShortName'] as String?,
            dropShortName: map['dropShortName'] as String?,
            vehicleNeeded: map['vehicleNeeded'] as String? ?? '',
            distanceKm: _asDouble(map['distanceKm']) ?? 0,
            etaMinutes: _asInt(map['etaMinutes']) ?? 0,
            routeShortLabel: map['routeShortLabel'] as String?,
            startedAt: _parseDate(map['startedAt']),
            completedAt: _parseDate(map['completedAt']),
            otpRequired: map['otpRequired'] as bool? ?? true,
            hasExpenses: map['hasExpenses'] as bool? ?? false,
            expensesTotal: _asDouble(map['expensesTotal']) ?? 0,
          );
        })
        .toList(growable: false);
  }

  static List<CustomChecklistItemCompletion> _checklistItems(Object? raw) {
    if (raw is! List) return const [];
    return raw
        .whereType<Map>()
        .map(
          (e) => CustomChecklistItemCompletion.fromJson(
            Map<String, dynamic>.from(e),
          ),
        )
        .toList(growable: false);
  }

  static List<CustomChecklistConfigItem>? _checklistConfig(Object? raw) {
    if (raw == null) return null;
    if (raw is! List) return null;
    return raw
        .whereType<Map>()
        .map(
          (e) =>
              CustomChecklistConfigItem.fromJson(Map<String, dynamic>.from(e)),
        )
        .toList(growable: false);
  }

  Trip toEntity() {
    return Trip(
      id: id,
      code: code,
      driverId: driverId,
      status: status,
      scheduledAt: scheduledAt,
      scheduledStartAt: scheduledStartAt,
      scheduledEndAt: scheduledEndAt,
      reportingAt: reportingAt,
      pickup: TripLocation(latitude: pickupLat, longitude: pickupLng),
      destination: TripLocation(latitude: dropLat, longitude: dropLng),
      startLocation: startLat != null && startLng != null
          ? TripLocation(latitude: startLat!, longitude: startLng!)
          : null,
      startedAt: startedAt,
      completedAt: completedAt,
      walletCreditAmount: walletCreditAmount,
      scheduledLabel: scheduledLabel,
      isToday: isToday,
      pickupAddress: pickupAddress,
      dropAddress: dropAddress,
      pickupShortName: pickupShortName,
      dropShortName: dropShortName,
      company: company,
      vehicleNeeded: vehicleNeeded,
      distanceKm: distanceKm,
      etaMinutes: etaMinutes,
      contactName: contactName,
      contactPhone: contactPhone,
      contactEmail: contactEmail,
      contactCompanyLabel: contactCompanyLabel,
      notes: notes,
      routeShortLabel: routeShortLabel,
      hasCloseSelfie: hasCloseSelfie,
      entityType: entityType,
      category: category,
      b2cType: b2cType,
      otpRequired: otpRequired,
      customChecklistConfig: customChecklistConfig,
      customChecklistItems: customChecklistItems,
      workType: workType,
      startOdometerReading: startOdometerReading,
      endOdometerReading: endOdometerReading,
      odometerDistanceKm: odometerDistanceKm,
      gpsDistanceKm: gpsDistanceKm,
      discrepancyPercent: discrepancyPercent,
      payoutHoldStatus: payoutHoldStatus,
      parentTripId: parentTripId,
      legIndex: legIndex,
      legs: legs,
      startLockedFromApi: startLockedFromApi,
      closureProgress: closureProgress,
      vehicle: vehicle,
      secondaryVehicle: secondaryVehicle,
      vehicleChangeLegs: vehicleChangeLegs,
      savedExpenses: savedExpenses,
    );
  }

  TripModel copyWith({
    TripStatus? status,
    DateTime? startedAt,
    DateTime? completedAt,
    double? walletCreditAmount,
    bool? hasCloseSelfie,
    double? startOdometerReading,
    double? endOdometerReading,
    double? odometerDistanceKm,
    double? gpsDistanceKm,
    double? discrepancyPercent,
    TripPayoutHoldStatus? payoutHoldStatus,
    List<TripLeg>? legs,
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
      startLat: startLat,
      startLng: startLng,
      scheduledLabel: scheduledLabel,
      isToday: isToday,
      pickupAddress: pickupAddress,
      dropAddress: dropAddress,
      pickupShortName: pickupShortName,
      dropShortName: dropShortName,
      company: company,
      vehicleNeeded: vehicleNeeded,
      distanceKm: distanceKm,
      etaMinutes: etaMinutes,
      contactName: contactName,
      contactPhone: contactPhone,
      contactEmail: contactEmail,
      contactCompanyLabel: contactCompanyLabel,
      notes: notes,
      routeShortLabel: routeShortLabel,
      startedAt: startedAt ?? this.startedAt,
      completedAt: completedAt ?? this.completedAt,
      walletCreditAmount: walletCreditAmount ?? this.walletCreditAmount,
      hasCloseSelfie: hasCloseSelfie ?? this.hasCloseSelfie,
      entityType: entityType,
      category: category,
      b2cType: b2cType,
      otpRequired: otpRequired,
      customChecklistConfig: customChecklistConfig,
      customChecklistItems: customChecklistItems,
      workType: workType,
      startOdometerReading: startOdometerReading ?? this.startOdometerReading,
      endOdometerReading: endOdometerReading ?? this.endOdometerReading,
      odometerDistanceKm: odometerDistanceKm ?? this.odometerDistanceKm,
      gpsDistanceKm: gpsDistanceKm ?? this.gpsDistanceKm,
      discrepancyPercent: discrepancyPercent ?? this.discrepancyPercent,
      payoutHoldStatus: payoutHoldStatus ?? this.payoutHoldStatus,
      parentTripId: parentTripId,
      legIndex: legIndex,
      legs: legs ?? this.legs,
      startLockedFromApi: startLockedFromApi,
      closureProgress: closureProgress,
      vehicle: vehicle,
      secondaryVehicle: secondaryVehicle,
      vehicleChangeLegs: vehicleChangeLegs,
      savedExpenses: savedExpenses,
    );
  }

  static TripStatus _statusFromApi(String? raw) {
    switch (raw) {
      case 'ongoing':
        return TripStatus.ongoing;
      case 'closed':
        return TripStatus.closed;
      case 'assigned':
      default:
        return TripStatus.assigned;
    }
  }

  static (double, double) _coord(Object? value) {
    if (value is Map) {
      final map = Map<String, dynamic>.from(value);
      return (
        _asDouble(map['latitude']) ?? 0,
        _asDouble(map['longitude']) ?? 0,
      );
    }
    return (0, 0);
  }

  static (double, double)? _optionalCoord(Object? value) {
    if (value is! Map) return null;
    final map = Map<String, dynamic>.from(value);
    final lat = _asDouble(map['latitude']);
    final lng = _asDouble(map['longitude']);
    if (lat == null || lng == null) return null;
    return (lat, lng);
  }

  static DateTime? _parseDate(Object? value) {
    if (value is! String || value.isEmpty) return null;
    return DateTime.tryParse(value)?.toUtc();
  }

  static double? _asDouble(Object? value) {
    if (value is num) return value.toDouble();
    if (value is String) return double.tryParse(value);
    return null;
  }

  static int? _asInt(Object? value) {
    if (value is int) return value;
    if (value is num) return value.toInt();
    if (value is String) return int.tryParse(value);
    return null;
  }
}
