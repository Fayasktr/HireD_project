import 'package:driver_app/features/trips/domain/services/trip_time_formatter.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const formatter = TripTimeFormatter();

  // Rule 19
  test(
    'should format UTC instant using the device local offset',
    () {
      final utc = DateTime.utc(2026, 10, 12, 5, 0); // 05:00 UTC
      const istOffset = Duration(hours: 5, minutes: 30);

      final formatted = formatter.formatForDisplay(
        utc,
        deviceTimeZoneOffset: istOffset,
      );

      // 05:00 UTC + 5:30 = 10:30 local
      expect(formatted.contains('10:30'), isTrue);
    },
  );

  test(
    'should not leave the displayed time in UTC when offset is non-zero',
    () {
      final utc = DateTime.utc(2026, 10, 12, 5, 0);
      const istOffset = Duration(hours: 5, minutes: 30);

      final formatted = formatter.formatForDisplay(
        utc,
        deviceTimeZoneOffset: istOffset,
      );

      expect(formatted.contains('05:00'), isFalse);
    },
  );
}
