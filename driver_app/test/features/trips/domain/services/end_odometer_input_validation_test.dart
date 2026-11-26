import 'package:driver_app/features/trips/domain/services/end_odometer_input_validation.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('EndOdometerInputValidation', () {
    test('rejects end below start', () {
      expect(
        EndOdometerInputValidation.validate(
          endOdometerReading: 99,
          startOdometerReading: 100,
          plannedDistanceKm: 14,
        ),
        isNotNull,
      );
    });

    test('rejects unchanged odometer when planned distance is meaningful', () {
      expect(
        EndOdometerInputValidation.validate(
          endOdometerReading: 1000,
          startOdometerReading: 1000,
          plannedDistanceKm: 14.2,
        ),
        isNotNull,
      );
    });

    test('allows unchanged odometer for tiny planned distance', () {
      expect(
        EndOdometerInputValidation.validate(
          endOdometerReading: 1000,
          startOdometerReading: 1000,
          plannedDistanceKm: 0.2,
        ),
        isNull,
      );
    });

    test('rejects odometer delta far beyond planned buffer', () {
      expect(
        EndOdometerInputValidation.validate(
          endOdometerReading: 1030,
          startOdometerReading: 1000,
          plannedDistanceKm: 14,
        ),
        isNotNull,
      );
    });

    test('allows odometer within buffer of planned distance', () {
      expect(
        EndOdometerInputValidation.validate(
          endOdometerReading: 1015,
          startOdometerReading: 1000,
          plannedDistanceKm: 14,
        ),
        isNull,
      );
    });
  });
}
