import 'package:driver_app/features/concern/domain/entities/concern_status.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_b2c_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_latest_concern.dart';
import 'package:driver_app/features/trips/domain/entities/trip_leg.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';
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
    this.startLat,
    this.startLng,
    required this.scheduledLabel,
    required this.isToday,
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
    this.latestConcern,
    this.startedAt,
    this.completedAt,
    this.walletCreditAmount,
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

  final String id;
  final String code;
  final String driverId;
  final TripStatus status;
  final DateTime scheduledAt;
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
  final String company;
  final String vehicleNeeded;
  final double distanceKm;
  final int etaMinutes;
  final String contactName;
  final String contactPhone;
  final String contactCompanyLabel;
  final String? notes;
  final String? routeShortLabel;
  final TripLatestConcern? latestConcern;
  final DateTime? startedAt;
  final DateTime? completedAt;
  final double? walletCreditAmount;
  final bool hasCloseSelfie;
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
  final String? parentTripId;
  final int? legIndex;
  final List<TripLeg> legs;

  bool get concernPending => latestConcern?.isPendingReview ?? false;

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
      company: json['company'] as String? ?? '',
      vehicleNeeded: json['vehicleNeeded'] as String? ?? '',
      distanceKm: _asDouble(json['distanceKm']) ?? 0,
      etaMinutes: _asInt(json['etaMinutes']) ?? 0,
      contactName: json['contactName'] as String? ?? '',
      contactPhone: json['contactPhone'] as String? ?? '',
      contactCompanyLabel: json['contactCompanyLabel'] as String? ?? '',
      notes: json['notes'] as String?,
      routeShortLabel: json['routeShortLabel'] as String?,
      latestConcern: _latestConcernFromJson(json),
      startedAt: _parseDate(json['startedAt']),
      completedAt: _parseDate(json['completedAt']),
      walletCreditAmount: _asDouble(json['walletCreditAmount']),
      hasCloseSelfie: json['hasCloseSelfie'] as bool? ?? false,
      entityType: TripEntityType.fromApi(json['entityType'] as String?),
      category: TripCategory.fromApi(json['category'] as String?),
      b2cType: TripB2cType.fromApi(json['b2cType'] as String?),
      otpRequired: json['otpRequired'] as bool? ?? true,
      customChecklistConfig: _checklistConfig(json['customChecklistConfig']),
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
    );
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

  /// Prefer API `latestConcern`. Fall back to legacy `concernPending` bool.
  static TripLatestConcern? _latestConcernFromJson(Map<String, dynamic> json) {
    if (json.containsKey('latestConcern')) {
      final latest = json['latestConcern'];
      if (latest is! Map) return null;
      final map = Map<String, dynamic>.from(latest);
      return TripLatestConcern(
        id: map['id'] as String? ?? '',
        type: _typeFromApi(map['type'] as String?),
        reason: map['reason'] as String? ?? '',
        description: map['description'] as String? ?? '',
        status: _statusFromConcernApi(map['status'] as String?),
        createdAt: _parseDate(map['createdAt']) ?? DateTime.now().toUtc(),
        remark: map['remark'] as String?,
      );
    }
    if (json['concernPending'] as bool? ?? false) {
      return TripLatestConcern.pendingReview();
    }
    return null;
  }

  static List<CustomChecklistConfigItem>? _checklistConfig(Object? raw) {
    if (raw == null) return null;
    if (raw is! List) return null;
    return raw
        .whereType<Map>()
        .map((e) => CustomChecklistConfigItem.fromJson(
              Map<String, dynamic>.from(e),
            ))
        .toList(growable: false);
  }

  Trip toEntity() {
    return Trip(
      id: id,
      code: code,
      driverId: driverId,
      status: status,
      scheduledAt: scheduledAt,
      pickup: TripLocation(latitude: pickupLat, longitude: pickupLng),
      destination: TripLocation(latitude: dropLat, longitude: dropLng),
      startLocation: startLat != null && startLng != null
          ? TripLocation(latitude: startLat!, longitude: startLng!)
          : null,
      latestConcern: latestConcern,
      startedAt: startedAt,
      completedAt: completedAt,
      walletCreditAmount: walletCreditAmount,
      scheduledLabel: scheduledLabel,
      isToday: isToday,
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
      hasCloseSelfie: hasCloseSelfie,
      entityType: entityType,
      category: category,
      b2cType: b2cType,
      otpRequired: otpRequired,
      customChecklistConfig: customChecklistConfig,
      startOdometerReading: startOdometerReading,
      endOdometerReading: endOdometerReading,
      odometerDistanceKm: odometerDistanceKm,
      gpsDistanceKm: gpsDistanceKm,
      discrepancyPercent: discrepancyPercent,
      payoutHoldStatus: payoutHoldStatus,
      parentTripId: parentTripId,
      legIndex: legIndex,
      legs: legs,
    );
  }

  TripModel copyWith({
    TripStatus? status,
    TripLatestConcern? latestConcern,
    bool clearLatestConcern = false,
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
      company: company,
      vehicleNeeded: vehicleNeeded,
      distanceKm: distanceKm,
      etaMinutes: etaMinutes,
      contactName: contactName,
      contactPhone: contactPhone,
      contactCompanyLabel: contactCompanyLabel,
      notes: notes,
      routeShortLabel: routeShortLabel,
      latestConcern: clearLatestConcern
          ? null
          : (latestConcern ?? this.latestConcern),
      startedAt: startedAt ?? this.startedAt,
      completedAt: completedAt ?? this.completedAt,
      walletCreditAmount: walletCreditAmount ?? this.walletCreditAmount,
      hasCloseSelfie: hasCloseSelfie ?? this.hasCloseSelfie,
      entityType: entityType,
      category: category,
      b2cType: b2cType,
      otpRequired: otpRequired,
      customChecklistConfig: customChecklistConfig,
      startOdometerReading: startOdometerReading ?? this.startOdometerReading,
      endOdometerReading: endOdometerReading ?? this.endOdometerReading,
      odometerDistanceKm: odometerDistanceKm ?? this.odometerDistanceKm,
      gpsDistanceKm: gpsDistanceKm ?? this.gpsDistanceKm,
      discrepancyPercent: discrepancyPercent ?? this.discrepancyPercent,
      payoutHoldStatus: payoutHoldStatus ?? this.payoutHoldStatus,
      parentTripId: parentTripId,
      legIndex: legIndex,
      legs: legs ?? this.legs,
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

  static ConcernType _typeFromApi(String? raw) {
    switch (raw?.toUpperCase()) {
      case 'EMERGENCY':
        return ConcernType.emergency;
      case 'PRE_TRIP':
      default:
        return ConcernType.preTrip;
    }
  }

  static ConcernStatus _statusFromConcernApi(String? raw) {
    switch (raw?.toUpperCase()) {
      case 'APPROVED':
        return ConcernStatus.approved;
      case 'REJECTED':
        return ConcernStatus.rejected;
      case 'PENDING_REVIEW':
      default:
        return ConcernStatus.pendingReview;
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
