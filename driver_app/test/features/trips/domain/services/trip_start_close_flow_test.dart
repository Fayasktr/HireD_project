import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/services/trip_otp_resolution.dart';
import 'package:driver_app/features/trips/domain/services/trip_start_close_flow.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  test('DELIVERY start steps include vehicle photos, not checklist', () {
    final steps = TripStartCloseFlow.startStepsFor(
      sampleTrip(category: TripCategory.delivery),
    );

    expect(steps, contains(TripStartStep.vehiclePhotos));
    expect(steps, isNot(contains(TripStartStep.customChecklist)));
    expect(steps, isNot(contains(TripStartStep.secondaryVehiclePhotos)));
  });

  test('OTHER_WORKS start steps include custom checklist only', () {
    final steps = TripStartCloseFlow.startStepsFor(
      sampleTrip(category: TripCategory.otherWorks, otpRequired: false),
    );

    expect(steps, contains(TripStartStep.customChecklist));
    expect(steps, isNot(contains(TripStartStep.vehiclePhotos)));
  });

  test('close steps omit OTP when OTHER_WORKS otpRequired false', () {
    final steps = TripStartCloseFlow.closeStepsFor(
      sampleTrip(category: TripCategory.otherWorks, otpRequired: false),
    );

    expect(steps, isNot(contains(TripCloseStep.otp)));
    expect(TripStartCloseFlow.otpFieldLabel(
      sampleTrip(category: TripCategory.otherWorks, otpRequired: false),
    ), isNull);
  });

  test('close steps include OTP label for RETURN', () {
    final trip = sampleTrip(category: TripCategory.returnTrip);
    final steps = TripStartCloseFlow.closeStepsFor(trip);

    expect(steps, contains(TripCloseStep.otp));
    expect(
      TripStartCloseFlow.otpFieldLabel(trip),
      TripOtpResolution.yardReceiverOtpLabel,
    );
  });
}
