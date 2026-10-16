import 'package:driver_app/features/concern/domain/entities/concern.dart';
import 'package:driver_app/features/concern/domain/entities/concern_location.dart';
import 'package:driver_app/features/concern/domain/entities/concern_status.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/domain/entities/create_concern_result.dart';

/// Create-concern API response (`201`).
class CreateConcernResponseDto {
  const CreateConcernResponseDto({
    required this.success,
    required this.message,
    required this.concernId,
    required this.status,
  });

  final bool success;
  final String message;
  final String concernId;
  final String status;

  factory CreateConcernResponseDto.fromJson(Map<String, dynamic> json) {
    final data = json['data'];
    final map = data is Map<String, dynamic> ? data : json;
    return CreateConcernResponseDto(
      success: map['success'] as bool? ?? true,
      message: map['message'] as String? ?? 'Concern created successfully',
      concernId: map['concernId'] as String? ?? '',
      status: map['status'] as String? ?? 'PENDING_REVIEW',
    );
  }

  CreateConcernResult toDomain() {
    return CreateConcernResult(
      concernId: concernId,
      status: _parseStatus(status),
      message: message,
    );
  }
}

/// Concern detail / history list item DTO.
class ConcernHistoryItemDto {
  const ConcernHistoryItemDto({
    required this.id,
    required this.tripId,
    required this.type,
    required this.reason,
    required this.description,
    required this.status,
    required this.createdAt,
    this.remark,
    this.latitude,
    this.longitude,
  });

  final String id;
  final String tripId;
  final String type;
  final String reason;
  final String description;
  final String status;
  final String createdAt;
  final String? remark;
  final double? latitude;
  final double? longitude;

  factory ConcernHistoryItemDto.fromJson(Map<String, dynamic> json) {
    final location = json['location'];
    double? lat;
    double? lng;
    if (location is Map<String, dynamic>) {
      lat = _asDouble(location['latitude']);
      lng = _asDouble(location['longitude']);
    } else {
      lat = _asDouble(json['latitude']);
      lng = _asDouble(json['longitude']);
    }

    return ConcernHistoryItemDto(
      id: json['id'] as String? ?? '',
      tripId: json['tripId'] as String? ?? '',
      type: json['type'] as String? ?? 'PRE_TRIP',
      reason: json['reason'] as String? ?? '',
      description: json['description'] as String? ?? '',
      status: json['status'] as String? ?? 'PENDING_REVIEW',
      createdAt: json['createdAt'] as String? ?? '',
      remark: json['remark'] as String?,
      latitude: lat,
      longitude: lng,
    );
  }

  Concern toDomain() {
    ConcernLocation? location;
    if (latitude != null && longitude != null) {
      location = ConcernLocation(latitude: latitude!, longitude: longitude!);
    }
    return Concern(
      id: id,
      tripId: tripId,
      type: _parseType(type),
      reason: reason,
      description: description,
      status: _parseStatus(status),
      createdAt:
          DateTime.tryParse(createdAt)?.toUtc() ?? DateTime.now().toUtc(),
      remark: remark,
      location: location,
    );
  }
}

ConcernStatus _parseStatus(String raw) {
  switch (raw.toUpperCase()) {
    case 'APPROVED':
      return ConcernStatus.approved;
    case 'REJECTED':
      return ConcernStatus.rejected;
    case 'PENDING_REVIEW':
    default:
      return ConcernStatus.pendingReview;
  }
}

ConcernType _parseType(String raw) {
  switch (raw.toUpperCase()) {
    case 'EMERGENCY':
      return ConcernType.emergency;
    case 'PRE_TRIP':
    default:
      return ConcernType.preTrip;
  }
}

double? _asDouble(Object? value) {
  if (value is num) return value.toDouble();
  if (value is String) return double.tryParse(value);
  return null;
}
