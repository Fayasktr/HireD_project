import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/services/trip_otp_resolution.dart';
import 'package:driver_app/features/trips/domain/services/trip_start_close_flow.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  test('DELIVERY start steps include selfie + vehicle photos, not checklist', () {
    final steps = TripStartCloseFlow.startStepsFor(
      sampleTrip(category: TripCategory.delivery),
    );

    expect(steps, contains(TripStartStep.startSelfie));
    expect(steps, contains(TripStartStep.vehiclePhotos));
    expect(steps, isNot(contains(TripStartStep.customChecklist)));
    expect(steps, isNot(contains(TripStartStep.secondaryVehiclePhotos)));
  });

  test('OTHER_WORKS start steps omit vehicle photos and checklist when empty', () {
    final steps = TripStartCloseFlow.startStepsFor(
      sampleTrip(category: TripCategory.otherWorks, otpRequired: false),
    );

    expect(steps, contains(TripStartStep.startSelfie));
    expect(steps, isNot(contains(TripStartStep.customChecklist)));
    expect(steps, isNot(contains(TripStartStep.vehiclePhotos)));
  });

  test('OTHER_WORKS start steps include custom checklist when configured', () {
    final steps = TripStartCloseFlow.startStepsFor(
      sampleTrip(
        category: TripCategory.otherWorks,
        otpRequired: false,
        customChecklistConfig: const [
          CustomChecklistConfigItem(id: 'a', label: 'Task A', required: true),
        ],
      ),
    );

    expect(steps, contains(TripStartStep.startSelfie));
    expect(steps, contains(TripStartStep.customChecklist));
    expect(steps, isNot(contains(TripStartStep.vehiclePhotos)));
  });

  test('close steps omit OTP when OTHER_WORKS otpRequired false', () {
    final steps = TripStartCloseFlow.closeStepsFor(
      sampleTrip(category: TripCategory.otherWorks, otpRequired: false),
    );

    expect(steps, contains(TripCloseStep.closeSelfie));
    expect(steps, isNot(contains(TripCloseStep.vehiclePhotos)));
    expect(steps, isNot(contains(TripCloseStep.otp)));
    expect(TripStartCloseFlow.otpFieldLabel(
      sampleTrip(category: TripCategory.otherWorks, otpRequired: false),
    ), isNull);
  });

  test('close steps include selfie, vehicle photos, OTP for RETURN', () {
    final trip = sampleTrip(category: TripCategory.returnTrip);
    final steps = TripStartCloseFlow.closeStepsFor(trip);

    expect(steps, contains(TripCloseStep.closeSelfie));
    expect(steps, contains(TripCloseStep.vehiclePhotos));
    expect(steps, contains(TripCloseStep.otp));
    expect(
      TripStartCloseFlow.otpFieldLabel(trip),
      TripOtpResolution.yardReceiverOtpLabel,
    );
  });
}
