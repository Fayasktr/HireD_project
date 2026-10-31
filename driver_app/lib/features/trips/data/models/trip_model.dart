import 'package:driver_app/features/concern/domain/entities/concern_status.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_latest_concern.dart';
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

  bool get concernPending => latestConcern?.isPendingReview ?? false;

  factory TripModel.fromJson(Map<String, dynamic> json) {
    final pickup = _coord(json['pickup']);
    final destination = _coord(json['destination']);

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
    );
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

  Trip toEntity() {
    return Trip(
      id: id,
      code: code,
      driverId: driverId,
      status: status,
      scheduledAt: scheduledAt,
      pickup: TripLocation(latitude: pickupLat, longitude: pickupLng),
      destination: TripLocation(latitude: dropLat, longitude: dropLng),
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
    if (value is Map<String, dynamic>) {
      return (
        _asDouble(value['latitude']) ?? 0,
        _asDouble(value['longitude']) ?? 0,
      );
    }
    return (0, 0);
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
