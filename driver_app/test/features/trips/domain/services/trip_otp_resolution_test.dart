import 'package:driver_app/features/trips/domain/entities/trip_b2c_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
import 'package:driver_app/features/trips/domain/services/trip_otp_resolution.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  group('TripOtpResolution labels', () {
    test('B2B DELIVERY → Receiver OTP', () {
      final trip = sampleTrip(category: TripCategory.delivery);
      expect(TripOtpResolution.isRequired(trip), isTrue);
      expect(TripOtpResolution.labelFor(trip), TripOtpResolution.receiverOtpLabel);
    });

    test('B2B VEHICLE_CHANGE → Receiver OTP', () {
      final trip = sampleTrip(category: TripCategory.vehicleChange);
      expect(TripOtpResolution.labelFor(trip), TripOtpResolution.receiverOtpLabel);
    });

    test('B2B RETURN → Yard Receiver OTP', () {
      final trip = sampleTrip(category: TripCategory.returnTrip);
      expect(
        TripOtpResolution.labelFor(trip),
        TripOtpResolution.yardReceiverOtpLabel,
      );
    });

    test('B2C → Customer OTP', () {
      final trip = sampleTrip(
        entityType: TripEntityType.b2c,
        b2cType: TripB2cType.roundTrip,
      );
      expect(TripOtpResolution.labelFor(trip), TripOtpResolution.customerOtpLabel);
    });

    test('OTHER_WORKS + otpRequired → Receiver OTP', () {
      final trip = sampleTrip(
        category: TripCategory.otherWorks,
        otpRequired: true,
      );
      expect(TripOtpResolution.isRequired(trip), isTrue);
      expect(TripOtpResolution.labelFor(trip), TripOtpResolution.receiverOtpLabel);
    });

    test('OTHER_WORKS without otp → skip', () {
      final trip = sampleTrip(
        category: TripCategory.otherWorks,
        otpRequired: false,
      );
      expect(TripOtpResolution.isRequired(trip), isFalse);
      expect(TripOtpResolution.labelFor(trip), isNull);
    });
  });
}
