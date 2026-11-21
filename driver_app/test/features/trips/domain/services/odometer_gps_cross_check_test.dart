import 'package:driver_app/features/trips/domain/services/odometer_gps_cross_check.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('OdometerGpsCrossCheck', () {
    test('clean match is not flagged', () {
      final result = OdometerGpsCrossCheck.evaluate(
        startOdometerReading: 1000,
        endOdometerReading: 1010,
        gpsDistanceKm: 10,
      );

      expect(result.odometerDistanceKm, 10);
      expect(result.discrepancyPercent, 0);
      expect(result.flagged, isFalse);
      expect(result.explanationRequired, isFalse);
    });

    test('flags when discrepancy percent > 10', () {
      // odo=12, gps=10 → 20%
      final result = OdometerGpsCrossCheck.evaluate(
        startOdometerReading: 1000,
        endOdometerReading: 1012,
        gpsDistanceKm: 10,
      );

      expect(result.discrepancyPercent, closeTo(20, 0.001));
      expect(result.flagged, isTrue);
      expect(result.explanationRequired, isTrue);
    });

    test('does not flag at exactly 10 percent', () {
      final result = OdometerGpsCrossCheck.evaluate(
        startOdometerReading: 1000,
        endOdometerReading: 1011,
        gpsDistanceKm: 10,
      );

      expect(result.discrepancyPercent, closeTo(10, 0.001));
      expect(result.flagged, isFalse);
    });

    test('flags when gpsDistanceKm is null (app does not track continuous GPS)',
        () {
      final result = OdometerGpsCrossCheck.evaluate(
        startOdometerReading: 1000,
        endOdometerReading: 1010,
        gpsDistanceKm: null,
      );

      expect(result.flagged, isTrue);
      expect(result.gpsDistanceMissing, isTrue);
      expect(result.explanationRequired, isTrue);
    });

    test('flags when gpsSignalPoor', () {
      final result = OdometerGpsCrossCheck.evaluate(
        startOdometerReading: 1000,
        endOdometerReading: 1010,
        gpsDistanceKm: 10,
        gpsSignalPoor: true,
      );

      expect(result.flagged, isTrue);
      expect(result.gpsSignalPoor, isTrue);
    });

    test('flags when gps is 0 but odometer traveled', () {
      final result = OdometerGpsCrossCheck.evaluate(
        startOdometerReading: 1000,
        endOdometerReading: 1005,
        gpsDistanceKm: 0,
      );

      expect(result.flagged, isTrue);
    });

    test('explanation length bounds', () {
      expect(OdometerGpsCrossCheck.isExplanationValid(null), isFalse);
      expect(OdometerGpsCrossCheck.isExplanationValid('short'), isFalse);
      expect(
        OdometerGpsCrossCheck.isExplanationValid('0123456789'),
        isTrue,
      );
      expect(
        OdometerGpsCrossCheck.isExplanationValid('x' * 1000),
        isTrue,
      );
      expect(
        OdometerGpsCrossCheck.isExplanationValid('x' * 1001),
        isFalse,
      );
    });
  });
}
