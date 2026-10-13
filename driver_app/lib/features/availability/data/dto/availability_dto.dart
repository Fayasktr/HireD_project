import 'package:driver_app/features/availability/domain/entities/driver_availability.dart';
import 'package:driver_app/features/availability/domain/services/availability_selection_policy.dart';

/// Wire format for availability API responses.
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

  factory AvailabilityDto.fromJson(Map<String, dynamic> json) {
    final driverId = json['driverId'] as String? ?? '';
    final unavailable = _readIsoDates(json['unavailableDates']);
    final trips = _readIsoDates(json['tripAssignedDates']);
    return AvailabilityDto(
      driverId: driverId,
      unavailableDates: unavailable,
      tripAssignedDates: trips,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'driverId': driverId,
      'unavailableDates': unavailableDates,
      if (tripAssignedDates.isNotEmpty) 'tripAssignedDates': tripAssignedDates,
    };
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
    // Ensure the calendar day is real (rejects 2026-13-40, etc.).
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
