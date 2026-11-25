import 'package:driver_app/features/availability/domain/entities/leave_request_record.dart';
import 'package:driver_app/features/availability/domain/services/availability_calendar_status.dart';

/// Wire format for leave / confirm availability API responses.
class LeaveRequestDto {
  const LeaveRequestDto({
    required this.id,
    required this.driverId,
    required this.forDate,
    required this.responseStatus,
    required this.requestStatus,
    required this.reason,
    required this.reviewedByAdminId,
    required this.reviewedAt,
    required this.reviewReason,
    required this.promptSentAt,
    required this.escalatedAt,
    required this.createdAt,
    required this.updatedAt,
  });

  final String id;
  final String driverId;
  final String forDate;
  final String responseStatus;
  final String requestStatus;
  final String? reason;
  final String? reviewedByAdminId;
  final String? reviewedAt;
  final String? reviewReason;
  final String? promptSentAt;
  final String? escalatedAt;
  final String? createdAt;
  final String? updatedAt;

  static final RegExp _isoDate = RegExp(r'^\d{4}-\d{2}-\d{2}$');

  factory LeaveRequestDto.fromMap(Map<String, dynamic> map) {
    final forDate = map['forDate']?.toString() ?? '';
    if (!_isoDate.hasMatch(forDate)) {
      throw FormatException('Invalid leave forDate: $forDate');
    }
    return LeaveRequestDto(
      id: map['id']?.toString() ?? '',
      driverId: map['driverId']?.toString() ?? '',
      forDate: forDate,
      responseStatus: map['responseStatus']?.toString() ?? '',
      requestStatus: map['requestStatus']?.toString() ?? '',
      reason: map['reason']?.toString(),
      reviewedByAdminId: map['reviewedByAdminId']?.toString(),
      reviewedAt: map['reviewedAt']?.toString(),
      reviewReason: map['reviewReason']?.toString(),
      promptSentAt: map['promptSentAt']?.toString(),
      escalatedAt: map['escalatedAt']?.toString(),
      createdAt: map['createdAt']?.toString(),
      updatedAt: map['updatedAt']?.toString(),
    );
  }

  LeaveRequestRecord toEntity() {
    return LeaveRequestRecord(
      id: id,
      driverId: driverId,
      forDate: _parseIsoDate(forDate),
      responseStatus: responseStatus,
      requestStatus: requestStatus,
      reason: reason,
      reviewedByAdminId: reviewedByAdminId,
      reviewedAt: _parseDateTime(reviewedAt),
      reviewReason: reviewReason,
      promptSentAt: _parseDateTime(promptSentAt),
      escalatedAt: _parseDateTime(escalatedAt),
      createdAt: _parseDateTime(createdAt),
      updatedAt: _parseDateTime(updatedAt),
    );
  }

  static DateTime _parseIsoDate(String value) {
    final parsed = DateTime.parse(value);
    return AvailabilityCalendarStatus.dateOnly(parsed);
  }

  static DateTime? _parseDateTime(String? value) {
    if (value == null || value.isEmpty) return null;
    return DateTime.parse(value).toUtc();
  }
}
