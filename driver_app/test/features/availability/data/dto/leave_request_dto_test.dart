import 'package:driver_app/features/availability/data/dto/leave_request_dto.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  group('LeaveRequestDto.fromMap', () {
    test('should parse a leave request record', () {
      final dto = LeaveRequestDto.fromMap({
        'id': '33333333-3333-4333-8333-333333333333',
        'driverId': '11111111-1111-4111-8111-111111111111',
        'forDate': '2026-11-24',
        'responseStatus': 'NO',
        'requestStatus': 'PENDING',
        'reason': 'Family medical appointment',
        'reviewedByAdminId': null,
        'reviewedAt': null,
        'reviewReason': null,
        'promptSentAt': '2026-11-23T12:30:00.000Z',
        'escalatedAt': null,
        'createdAt': '2026-11-23T12:36:00.000Z',
        'updatedAt': '2026-11-23T12:36:00.000Z',
      });

      expect(dto.id, '33333333-3333-4333-8333-333333333333');
      expect(dto.responseStatus, 'NO');
      expect(dto.requestStatus, 'PENDING');
      expect(dto.reason, 'Family medical appointment');
    });

    test('should map to domain LeaveRequestRecord', () {
      final dto = LeaveRequestDto(
        id: '33333333-3333-4333-8333-333333333333',
        driverId: '11111111-1111-4111-8111-111111111111',
        forDate: '2026-11-24',
        responseStatus: 'YES',
        requestStatus: 'APPROVED',
        reason: null,
        reviewedByAdminId: null,
        reviewedAt: null,
        reviewReason: null,
        promptSentAt: '2026-11-23T12:30:00.000Z',
        escalatedAt: null,
        createdAt: '2026-11-23T12:30:00.000Z',
        updatedAt: '2026-11-23T12:35:00.000Z',
      );

      final entity = dto.toEntity();

      expect(entity.forDate, day(2026, 11, 24));
      expect(entity.responseStatus, 'YES');
      expect(entity.requestStatus, 'APPROVED');
      expect(entity.reason, isNull);
      expect(entity.promptSentAt, DateTime.utc(2026, 11, 23, 12, 30));
    });

    test('should throw FormatException when forDate is malformed', () {
      expect(
        () => LeaveRequestDto.fromMap({
          'id': 'x',
          'driverId': 'y',
          'forDate': '24-11-2026',
          'responseStatus': 'NO',
          'requestStatus': 'PENDING',
        }),
        throwsA(isA<FormatException>()),
      );
    });
  });
}
