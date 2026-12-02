import 'package:driver_app/features/trips/domain/services/end_odometer_input_validation.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('EndOdometerInputValidation', () {
    test('rejects when end equals start', () {
      expect(
        EndOdometerInputValidation.validate(
          endOdometerReading: 1000,
          startOdometerReading: 1000,
        ),
        TripsStrings.endOdometerUnchangedError,
      );
    });

    test('rejects end below start', () {
      expect(
        EndOdometerInputValidation.validate(
          endOdometerReading: 99,
          startOdometerReading: 100,
        ),
        TripsStrings.endOdometerLowerThanStartError,
      );
    });

    test('allows end above start', () {
      expect(
        EndOdometerInputValidation.validate(
          endOdometerReading: 1015,
          startOdometerReading: 1000,
        ),
        isNull,
      );
    });

    test('skips when start reading is unknown', () {
      expect(
        EndOdometerInputValidation.validate(
          endOdometerReading: 1000,
          startOdometerReading: null,
        ),
        isNull,
      );
    });
  });
}
