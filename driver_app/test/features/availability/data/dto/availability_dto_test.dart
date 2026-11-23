import 'package:driver_app/features/availability/data/dto/availability_dto.dart';
import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  group('AvailabilityDto.fromJson', () {
    test('should parse Phase 2 calendar fields including tomorrow status', () {
      final dto = AvailabilityDto.fromJson({
        'driverId': '11111111-1111-4111-8111-111111111111',
        'driverCode': 'DRV-101',
        'unavailableDates': ['2026-11-26'],
        'pendingLeaveDates': ['2026-11-25'],
        'rejectedLeaveDates': ['2026-11-27'],
        'tripAssignedDates': ['2026-11-24'],
        'tomorrow': {
          'forDate': '2026-11-24',
          'status': 'NOT_MARKED',
        },
      });

      expect(dto.driverId, '11111111-1111-4111-8111-111111111111');
      expect(dto.driverCode, 'DRV-101');
      expect(dto.unavailableDates, ['2026-11-26']);
      expect(dto.pendingLeaveDates, ['2026-11-25']);
      expect(dto.rejectedLeaveDates, ['2026-11-27']);
      expect(dto.tripAssignedDates, ['2026-11-24']);
      expect(dto.tomorrow?.forDate, '2026-11-24');
      expect(dto.tomorrow?.status, 'NOT_MARKED');
    });

    test('should treat missing date lists as empty', () {
      final dto = AvailabilityDto.fromJson({
        'driverId': 'DRV-001',
      });

      expect(dto.unavailableDates, isEmpty);
      expect(dto.pendingLeaveDates, isEmpty);
      expect(dto.rejectedLeaveDates, isEmpty);
      expect(dto.tripAssignedDates, isEmpty);
      expect(dto.tomorrow, isNull);
    });

    test('should throw FormatException when an unavailable date is malformed',
        () {
      expect(
        () => AvailabilityDto.fromJson({
          'driverId': 'DRV-001',
          'unavailableDates': ['14/10/2026'],
        }),
        throwsA(isA<FormatException>()),
      );
    });

    test('should throw FormatException when tomorrow status is unknown', () {
      expect(
        () => AvailabilityDto.fromJson({
          'driverId': 'DRV-001',
          'tomorrow': {'forDate': '2026-11-24', 'status': 'MAYBE'},
        }),
        throwsA(isA<FormatException>()),
      );
    });
  });

  group('AvailabilityDto mapping', () {
    test('should map to snapshot with pending, rejected, and tomorrow', () {
      final dto = AvailabilityDto(
        driverId: '11111111-1111-4111-8111-111111111111',
        driverCode: 'DRV-101',
        unavailableDates: const ['2026-11-26'],
        pendingLeaveDates: const ['2026-11-25'],
        rejectedLeaveDates: const ['2026-11-27'],
        tripAssignedDates: const ['2026-11-24'],
        tomorrow: const TomorrowAvailabilityDto(
          forDate: '2026-11-24',
          status: 'LEAVE_PENDING',
        ),
      );

      final snapshot = dto.toSnapshot();

      expect(snapshot.availability.driverCode, 'DRV-101');
      expect(snapshot.availability.unavailableDates, [day(2026, 11, 26)]);
      expect(snapshot.availability.pendingLeaveDates, [day(2026, 11, 25)]);
      expect(snapshot.availability.rejectedLeaveDates, [day(2026, 11, 27)]);
      expect(snapshot.tripAssignedDates, [day(2026, 11, 24)]);
      expect(snapshot.tomorrow?.forDate, day(2026, 11, 24));
      expect(
        snapshot.tomorrow?.status,
        TomorrowAvailabilityStatus.leavePending,
      );
    });

    test('should round-trip through toMap and fromMap', () {
      final original = AvailabilityDto(
        driverId: 'DRV-001',
        driverCode: 'DRV-101',
        unavailableDates: const ['2026-11-26'],
        pendingLeaveDates: const ['2026-11-25'],
        rejectedLeaveDates: const ['2026-11-27'],
        tripAssignedDates: const ['2026-11-24'],
        tomorrow: const TomorrowAvailabilityDto(
          forDate: '2026-11-24',
          status: 'YES',
        ),
      );

      final restored = AvailabilityDto.fromMap(original.toMap());

      expect(restored.driverId, original.driverId);
      expect(restored.driverCode, original.driverCode);
      expect(restored.unavailableDates, original.unavailableDates);
      expect(restored.pendingLeaveDates, original.pendingLeaveDates);
      expect(restored.rejectedLeaveDates, original.rejectedLeaveDates);
      expect(restored.tripAssignedDates, original.tripAssignedDates);
      expect(restored.tomorrow?.forDate, original.tomorrow?.forDate);
      expect(restored.tomorrow?.status, original.tomorrow?.status);
    });
  });

  group('confirm and leave request bodies', () {
    test('should build PATCH confirm body with optional forDate only', () {
      expect(
        AvailabilityDto.confirmRequestMap(forDate: '2026-11-24'),
        {'forDate': '2026-11-24'},
      );
      expect(AvailabilityDto.confirmRequestMap(), isEmpty);
    });

    test('should build leave request body with optional forDate and reason', () {
      expect(
        AvailabilityDto.leaveRequestMap(
          forDate: '2026-11-24',
          reason: 'Family medical appointment',
        ),
        {
          'forDate': '2026-11-24',
          'reason': 'Family medical appointment',
        },
      );
      expect(AvailabilityDto.leaveRequestMap(), isEmpty);
      expect(
        AvailabilityDto.leaveRequestMap(reason: 'x'),
        {'reason': 'x'},
      );
    });
  });
}
