import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/evidence_capture_source.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_evidence_flow_controller.dart';
import 'package:driver_app/features/trips/presentation/view_models/trip_evidence_flow_step.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  TripEvidenceFlowController deliveryController() {
    return TripEvidenceFlowController(
      trip: sampleTrip(status: TripStatus.assigned).copyWith(
        category: TripCategory.delivery,
      ),
    );
  }

  test('delivery plan starts at startSelfie', () {
    final c = deliveryController();
    expect(c.step, TripEvidenceFlowStep.startSelfie);
    expect(c.plan.contains(TripEvidenceFlowStep.closeSelfie), isTrue);
    expect(c.plan.contains(TripEvidenceFlowStep.closeVehiclePhotos), isTrue);
    expect(c.plan.contains(TripEvidenceFlowStep.otp), isTrue);
  });

  test('rejects gallery capture source', () {
    final c = deliveryController();
    expect(EvidenceCaptureSource.isAllowedName('gallery'), isFalse);
    final err = c.setEvidencePhoto(
      slot: 'front',
      path: '/x.jpg',
      source: EvidenceCaptureSource.camera,
    );
    expect(err, isNull);
    expect(c.frontPath, '/x.jpg');
  });

  test('start selfie object key gates advance into pre-trip', () {
    final c = deliveryController();
    expect(c.canAdvanceFromStartSelfie, isFalse);
    expect(c.advance(), isFalse);
    c.startSelfieObjectKey =
        'trip-start-selfies/dummy/t1/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee0';
    expect(c.advance(), isTrue);
    expect(c.step, TripEvidenceFlowStep.preTripPhotos);
  });

  test('cannot advance pre-trip until all four angles set', () {
    final c = deliveryController();
    c.startSelfieObjectKey = 'trip-start-selfies/x';
    c.advance();
    expect(c.canAdvanceFromPreTrip, isFalse);
    for (final slot in ['front', 'back', 'left', 'right']) {
      c.setEvidencePhoto(
        slot: slot,
        path: '/$slot.jpg',
        source: EvidenceCaptureSource.camera,
      );
    }
    expect(c.canAdvanceFromPreTrip, isTrue);
    expect(c.advance(), isTrue);
    expect(c.step, TripEvidenceFlowStep.startOdometer);
  });

  test('start odometer gate then execution', () {
    final c = deliveryController();
    c.startSelfieObjectKey = 'trip-start-selfies/x';
    c.advance();
    for (final slot in ['front', 'back', 'left', 'right']) {
      c.setEvidencePhoto(
        slot: slot,
        path: '/$slot.jpg',
        source: EvidenceCaptureSource.camera,
      );
    }
    c.advance();
    expect(c.advance(), isFalse);
    c.startOdometerReading = 100;
    c.setEvidencePhoto(
      slot: 'startOdometer',
      path: '/odo.jpg',
      source: EvidenceCaptureSource.camera,
    );
    expect(c.advance(), isTrue);
    expect(c.step, TripEvidenceFlowStep.execution);
  });

  test('close selfie then vehicle photos before end odometer', () {
    final c = deliveryController();
    c.goTo(TripEvidenceFlowStep.closeSelfie);
    expect(c.advance(), isFalse);
    c.closeSelfieVerified = true;
    expect(c.advance(), isTrue);
    expect(c.step, TripEvidenceFlowStep.closeVehiclePhotos);
    expect(c.canAdvanceFromCloseVehiclePhotos, isFalse);
    for (final slot in ['front', 'back', 'left', 'right']) {
      c.setEvidencePhoto(
        slot: slot,
        path: '/end-$slot.jpg',
        source: EvidenceCaptureSource.camera,
      );
    }
    expect(c.advance(), isTrue);
    expect(c.step, TripEvidenceFlowStep.endOdometer);
  });

  test('end odometer advances to OTP; discrepancy is post-close', () {
    final c = deliveryController();
    c.goTo(TripEvidenceFlowStep.endOdometer);
    c.startOdometerReading = 100;
    c.endOdometerReading = 150;
    c.setEvidencePhoto(
      slot: 'endOdometer',
      path: '/end.jpg',
      source: EvidenceCaptureSource.camera,
    );
    c.gpsDistanceKm = null;
    expect(c.advance(), isTrue);
    expect(c.step, TripEvidenceFlowStep.otp);
    expect(c.plan.contains(TripEvidenceFlowStep.discrepancyExplanation), isFalse);
  });

  test('other works without OTP skips otp after end odometer', () {
    final c = TripEvidenceFlowController(
      trip: sampleTrip().copyWith(
        category: TripCategory.otherWorks,
        otpRequired: false,
        customChecklistConfig: const [
          CustomChecklistConfigItem(id: 'a', label: 'A', required: true),
        ],
      ),
    );
    expect(c.plan.contains(TripEvidenceFlowStep.otp), isFalse);
    expect(c.plan.contains(TripEvidenceFlowStep.closeVehiclePhotos), isFalse);
    c.checklistCompletions['a'] = true;
    expect(c.canAdvanceFromPreTrip, isTrue);
    c.goTo(TripEvidenceFlowStep.endOdometer);
    c.startOdometerReading = 10;
    c.endOdometerReading = 20;
    c.gpsDistanceKm = 10;
    c.setEvidencePhoto(
      slot: 'endOdometer',
      path: '/end.jpg',
      source: EvidenceCaptureSource.camera,
    );
    expect(c.advance(), isTrue);
    expect(c.step, TripEvidenceFlowStep.completed);
  });
}
