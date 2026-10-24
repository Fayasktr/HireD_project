import 'package:driver_app/features/availability/data/dto/availability_dto.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  group('AvailabilityDto.fromJson', () {
    test('should parse driver id and individual unavailable ISO dates', () {
      final dto = AvailabilityDto.fromJson({
        'driverId': 'DRV-001',
        'unavailableDates': ['2026-10-14', '2026-10-15', '2026-10-21'],
        'tripAssignedDates': ['2026-10-03', '2026-10-05'],
      });

      expect(dto.driverId, 'DRV-001');
      expect(dto.unavailableDates, [
        '2026-10-14',
        '2026-10-15',
        '2026-10-21',
      ]);
      expect(dto.tripAssignedDates, ['2026-10-03', '2026-10-05']);
    });

    test('should treat a missing unavailableDates field as empty', () {
      final dto = AvailabilityDto.fromJson({
        'driverId': 'DRV-001',
      });

      expect(dto.unavailableDates, isEmpty);
      expect(dto.tripAssignedDates, isEmpty);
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
  });

  group('AvailabilityDto mapping', () {
    test('should map to entity with date-only unavailable values', () {
      const dto = AvailabilityDto(
        driverId: 'DRV-001',
        unavailableDates: ['2026-10-14', '2026-10-21'],
      );

      final entity = dto.toEntity();

      expect(entity.driverId, 'DRV-001');
      expect(entity.unavailableDates, [day(2026, 10, 14), day(2026, 10, 21)]);
    });

    test('should map to snapshot including trip assigned dates', () {
      const dto = AvailabilityDto(
        driverId: 'DRV-001',
        unavailableDates: ['2026-10-14'],
        tripAssignedDates: ['2026-10-05'],
      );

      final snapshot = dto.toSnapshot();

      expect(snapshot.availability.unavailableDates, [day(2026, 10, 14)]);
      expect(snapshot.tripAssignedDates, [day(2026, 10, 5)]);
    });

    test('should serialize unavailable dates as individual ISO strings', () {
      const dto = AvailabilityDto(
        driverId: 'DRV-001',
        unavailableDates: ['2026-10-14', '2026-10-15', '2026-10-16'],
      );

      expect(dto.toMap()['unavailableDates'], [
        '2026-10-14',
        '2026-10-15',
        '2026-10-16',
      ]);
      expect(dto.toMap().containsKey('unavailableRange'), isFalse);
    });

    test('should round-trip through toMap and fromMap', () {
      const original = AvailabilityDto(
        driverId: 'DRV-001',
        unavailableDates: ['2026-10-14', '2026-10-21'],
        tripAssignedDates: ['2026-10-05'],
      );

      final restored = AvailabilityDto.fromMap(original.toMap());

      expect(restored.driverId, original.driverId);
      expect(restored.unavailableDates, original.unavailableDates);
      expect(restored.tripAssignedDates, original.tripAssignedDates);
    });
  });
}
