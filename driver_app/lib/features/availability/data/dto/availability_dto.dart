import 'package:driver_app/features/availability/domain/entities/driver_availability.dart';
import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';
import 'package:driver_app/features/availability/domain/services/availability_calendar_status.dart';

/// Tomorrow block in the GET availability response.
class TomorrowAvailabilityDto {
  const TomorrowAvailabilityDto({
    required this.forDate,
    required this.status,
  });

  final String forDate;
  final String status;

  factory TomorrowAvailabilityDto.fromMap(Map<String, dynamic> map) {
    final forDate = map['forDate']?.toString() ?? '';
    final status = map['status']?.toString() ?? '';
    // Validate status early.
    TomorrowAvailabilityStatus.fromApi(status);
    if (!RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(forDate)) {
      throw FormatException('Invalid tomorrow forDate: $forDate');
    }
    return TomorrowAvailabilityDto(forDate: forDate, status: status);
  }

  Map<String, dynamic> toMap() => {
        'forDate': forDate,
        'status': status,
      };

  TomorrowAvailability toEntity() {
    return TomorrowAvailability(
      forDate: AvailabilityDto.parseIsoDate(forDate),
      status: TomorrowAvailabilityStatus.fromApi(status),
    );
  }
}

/// Wire format for availability calendar API response bodies.
class AvailabilityDto {
  const AvailabilityDto({
    required this.driverId,
    this.driverCode,
    required this.unavailableDates,
    this.pendingLeaveDates = const [],
    this.rejectedLeaveDates = const [],
    this.tripAssignedDates = const [],
    this.tomorrow,
  });

  final String driverId;
  final String? driverCode;
  final List<String> unavailableDates;
  final List<String> pendingLeaveDates;
  final List<String> rejectedLeaveDates;
  final List<String> tripAssignedDates;
  final TomorrowAvailabilityDto? tomorrow;

  static final RegExp _isoDate = RegExp(r'^\d{4}-\d{2}-\d{2}$');

  factory AvailabilityDto.fromMap(Map<String, dynamic> map) {
    TomorrowAvailabilityDto? tomorrow;
    final rawTomorrow = map['tomorrow'];
    if (rawTomorrow is Map<String, dynamic>) {
      tomorrow = TomorrowAvailabilityDto.fromMap(rawTomorrow);
    }

    return AvailabilityDto(
      driverId: map['driverId'] as String? ?? '',
      driverCode: map['driverCode'] as String?,
      unavailableDates: _readIsoDates(map['unavailableDates']),
      pendingLeaveDates: _readIsoDates(map['pendingLeaveDates']),
      rejectedLeaveDates: _readIsoDates(map['rejectedLeaveDates']),
      tripAssignedDates: _readIsoDates(map['tripAssignedDates']),
      tomorrow: tomorrow,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'driverId': driverId,
      'driverCode': ?driverCode,
      'unavailableDates': List<String>.from(unavailableDates),
      'pendingLeaveDates': List<String>.from(pendingLeaveDates),
      'rejectedLeaveDates': List<String>.from(rejectedLeaveDates),
      'tripAssignedDates': List<String>.from(tripAssignedDates),
      'tomorrow': ?tomorrow?.toMap(),
    };
  }

  factory AvailabilityDto.fromJson(Map<String, dynamic> json) =>
      AvailabilityDto.fromMap(json);

  Map<String, dynamic> toJson() => toMap();

  /// Request body for `PATCH /driver/availability`.
  static Map<String, dynamic> confirmRequestMap({String? forDate}) {
    return {
      'forDate': ?forDate,
    };
  }

  /// Request body for `POST /driver/leave-requests`.
  static Map<String, dynamic> leaveRequestMap({
    String? forDate,
    String? reason,
  }) {
    return {
      'forDate': ?forDate,
      'reason': ?reason,
    };
  }

  DriverAvailability toEntity() {
    return DriverAvailability(
      driverId: driverId,
      driverCode: driverCode,
      unavailableDates: unavailableDates.map(parseIsoDate).toList(),
      pendingLeaveDates: pendingLeaveDates.map(parseIsoDate).toList(),
      rejectedLeaveDates: rejectedLeaveDates.map(parseIsoDate).toList(),
    );
  }

  AvailabilityCalendarSnapshot toSnapshot() {
    return AvailabilityCalendarSnapshot(
      availability: toEntity(),
      tripAssignedDates: tripAssignedDates.map(parseIsoDate).toList(),
      tomorrow: tomorrow?.toEntity(),
    );
  }

  static List<String> _readIsoDates(Object? raw) {
    if (raw == null) return const [];
    if (raw is! List) {
      throw const FormatException('date list must be a list');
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
    parseIsoDate(value);
    return value;
  }

  static DateTime parseIsoDate(String value) {
    final parsed = DateTime.parse(value);
    return AvailabilityCalendarStatus.dateOnly(parsed);
  }

  static String toIsoDate(DateTime date) {
    final day = AvailabilityCalendarStatus.dateOnly(date);
    final month = day.month.toString().padLeft(2, '0');
    final dayNum = day.day.toString().padLeft(2, '0');
    return '${day.year}-$month-$dayNum';
  }
}
