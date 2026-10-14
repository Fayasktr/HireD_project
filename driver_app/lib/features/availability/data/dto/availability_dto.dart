import 'package:driver_app/features/availability/domain/entities/driver_availability.dart';
import 'package:driver_app/features/availability/domain/services/availability_selection_policy.dart';

/// Wire format for availability API request/response bodies.
class AvailabilityDto {
  const AvailabilityDto({
    required this.driverId,
    required this.unavailableDates,
    this.tripAssignedDates = const [],
  });

  final String driverId;

  /// ISO date strings `yyyy-MM-dd`.
  final List<String> unavailableDates;

  /// ISO date strings for trip-assigned days (optional on save responses).
  final List<String> tripAssignedDates;

  static final RegExp _isoDate = RegExp(r'^\d{4}-\d{2}-\d{2}$');

  /// Parses an API JSON object (map) into a DTO.
  factory AvailabilityDto.fromMap(Map<String, dynamic> map) {
    final driverId = map['driverId'] as String? ?? '';
    final unavailable = _readIsoDates(map['unavailableDates']);
    final trips = _readIsoDates(map['tripAssignedDates']);
    return AvailabilityDto(
      driverId: driverId,
      unavailableDates: unavailable,
      tripAssignedDates: trips,
    );
  }

  /// Serializes this DTO to an API JSON object (map).
  Map<String, dynamic> toMap() {
    return {
      'driverId': driverId,
      'unavailableDates': List<String>.from(unavailableDates),
      if (tripAssignedDates.isNotEmpty)
        'tripAssignedDates': List<String>.from(tripAssignedDates),
    };
  }

  /// Alias for [fromMap] (existing tests / callers).
  factory AvailabilityDto.fromJson(Map<String, dynamic> json) =>
      AvailabilityDto.fromMap(json);

  /// Alias for [toMap] (existing tests / callers).
  Map<String, dynamic> toJson() => toMap();

  /// Request body for `PUT /driver/availability`.
  static Map<String, dynamic> saveRequestMap({
    required List<String> unavailableDates,
  }) {
    return {
      'unavailableDates': List<String>.from(unavailableDates),
    };
  }

  AvailabilityDto copyWith({
    String? driverId,
    List<String>? unavailableDates,
    List<String>? tripAssignedDates,
  }) {
    return AvailabilityDto(
      driverId: driverId ?? this.driverId,
      unavailableDates: unavailableDates ?? this.unavailableDates,
      tripAssignedDates: tripAssignedDates ?? this.tripAssignedDates,
    );
  }

  DriverAvailability toEntity() {
    return DriverAvailability(
      driverId: driverId,
      unavailableDates: unavailableDates.map(_parseIsoDate).toList(),
    );
  }

  AvailabilityCalendarSnapshot toSnapshot() {
    return AvailabilityCalendarSnapshot(
      availability: toEntity(),
      tripAssignedDates: tripAssignedDates.map(_parseIsoDate).toList(),
    );
  }

  static List<String> _readIsoDates(Object? raw) {
    if (raw == null) return const [];
    if (raw is! List) {
      throw const FormatException('unavailableDates must be a list');
    }
    return [
      for (final item in raw) _validateIsoDate(item),
    ];
  }

  static String _validateIsoDate(Object? item) {
    final value = item?.toString() ?? '';
    if (!_isoDate.hasMatch(value)) {
      throw FormatException('Invalid availability date: $value');
    }
    _parseIsoDate(value);
    return value;
  }

  static DateTime _parseIsoDate(String value) {
    final parsed = DateTime.parse(value);
    return AvailabilitySelectionPolicy.dateOnly(parsed);
  }

  static String toIsoDate(DateTime date) {
    final day = AvailabilitySelectionPolicy.dateOnly(date);
    final month = day.month.toString().padLeft(2, '0');
    final dayNum = day.day.toString().padLeft(2, '0');
    return '${day.year}-$month-$dayNum';
  }
}
