import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/trip_b2c_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_type.dart';
import 'package:driver_app/features/trips/domain/services/trip_evidence_requirements.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  group('TripEvidenceRequirements matrix', () {
    test('B2B DELIVERY requires vehicle photos + OTP, not secondary/checklist',
        () {
      final reqs = TripEvidenceRequirements.forTrip(
        sampleTrip(
          entityType: TripEntityType.b2b,
          category: TripCategory.delivery,
        ),
      );

      expect(reqs.requiresStartSelfie, isTrue);
      expect(reqs.requiresCloseSelfie, isTrue);
      expect(reqs.requiresStartOdometer, isTrue);
      expect(reqs.requiresVehiclePhotos, isTrue);
      expect(reqs.requiresCloseVehiclePhotos, isTrue);
      expect(reqs.requiresSecondaryVehiclePhotos, isFalse);
      expect(reqs.requiresHandoverChecklist, isFalse);
      expect(reqs.requiresCustomChecklist, isFalse);
      expect(reqs.requiresOtpOnClose, isTrue);
      expect(reqs.startEvidenceTypes, contains(TripEvidenceType.startOdometer));
      expect(reqs.startEvidenceTypes, contains(TripEvidenceType.vehicleFront));
      expect(reqs.closeEvidenceTypes, contains(TripEvidenceType.vehicleFront));
      expect(reqs.closeEvidenceTypes, contains(TripEvidenceType.endOdometer));
    });

    test('B2B RETURN same vehicle photos + OTP', () {
      final reqs = TripEvidenceRequirements.forTrip(
        sampleTrip(category: TripCategory.returnTrip),
      );

      expect(reqs.requiresVehiclePhotos, isTrue);
      expect(reqs.requiresOtpOnClose, isTrue);
      expect(reqs.requiresCustomChecklist, isFalse);
    });

    test('VEHICLE_CHANGE legacy flat requires secondary photos + handover', () {
      final reqs = TripEvidenceRequirements.forTrip(
        sampleTrip(category: TripCategory.vehicleChange),
      );

      expect(reqs.requiresVehiclePhotos, isTrue);
      expect(reqs.requiresSecondaryVehiclePhotos, isTrue);
      expect(reqs.requiresHandoverChecklist, isTrue);
      expect(reqs.requiresCustomChecklist, isFalse);
      expect(reqs.requiresOtpOnClose, isTrue);
      expect(
        reqs.startEvidenceTypes,
        contains(TripEvidenceType.secondaryVehicleFront),
      );
    });

    test('VEHICLE_CHANGE child leg uses single-vehicle evidence + OTP', () {
      final reqs = TripEvidenceRequirements.forTrip(
        sampleTrip(
          id: 'leg-1',
          category: TripCategory.delivery,
          parentTripId: 'parent-1',
          legIndex: 1,
        ),
      );

      expect(reqs.requiresVehiclePhotos, isTrue);
      expect(reqs.requiresSecondaryVehiclePhotos, isFalse);
      expect(reqs.requiresHandoverChecklist, isFalse);
      expect(reqs.requiresOtpOnClose, isTrue);
      expect(
        reqs.startEvidenceTypes,
        isNot(contains(TripEvidenceType.secondaryVehicleFront)),
      );
    });

    test('OTHER_WORKS skips vehicle photos and OTP when otpRequired false', () {
      final reqs = TripEvidenceRequirements.forTrip(
        sampleTrip(
          category: TripCategory.otherWorks,
          otpRequired: false,
        ),
      );

      expect(reqs.requiresVehiclePhotos, isFalse);
      expect(reqs.requiresCloseVehiclePhotos, isFalse);
      expect(reqs.requiresSecondaryVehiclePhotos, isFalse);
      expect(reqs.requiresCustomChecklist, isFalse);
      expect(reqs.requiresOtpOnClose, isFalse);
      expect(
        reqs.startEvidenceTypes,
        isNot(contains(TripEvidenceType.vehicleFront)),
      );
      expect(
        reqs.closeEvidenceTypes,
        isNot(contains(TripEvidenceType.vehicleFront)),
      );
    });

    test('OTHER_WORKS shows checklist only when config is present', () {
      final reqs = TripEvidenceRequirements.forTrip(
        sampleTrip(
          category: TripCategory.otherWorks,
          otpRequired: false,
          customChecklistConfig: const [
            CustomChecklistConfigItem(
              id: 'gloves',
              label: 'Wear gloves',
              required: true,
            ),
          ],
        ),
      );

      expect(reqs.requiresCustomChecklist, isTrue);
      expect(reqs.startEvidenceTypes, isNot(contains(TripEvidenceType.customStep)));
    });

    test('OTHER_WORKS includes CUSTOM_STEP when checklist has photo step', () {
      final reqs = TripEvidenceRequirements.forTrip(
        sampleTrip(
          category: TripCategory.otherWorks,
          otpRequired: false,
          customChecklistConfig: const [
            CustomChecklistConfigItem(
              id: 'bill',
              label: 'Upload fuel bill photo',
              type: CustomChecklistItemType.photo,
              required: true,
            ),
          ],
        ),
      );

      expect(reqs.requiresCustomChecklist, isTrue);
      expect(reqs.startEvidenceTypes, contains(TripEvidenceType.customStep));
    });

    test('OTHER_WORKS with otpRequired still requires OTP', () {
      final reqs = TripEvidenceRequirements.forTrip(
        sampleTrip(category: TripCategory.otherWorks, otpRequired: true),
      );

      expect(reqs.requiresOtpOnClose, isTrue);
    });

    test('B2C always requires OTP and vehicle photos', () {
      final reqs = TripEvidenceRequirements.forTrip(
        sampleTrip(
          entityType: TripEntityType.b2c,
          category: TripCategory.delivery,
          b2cType: TripB2cType.oneWay,
        ),
      );

      expect(reqs.requiresVehiclePhotos, isTrue);
      expect(reqs.requiresOtpOnClose, isTrue);
    });

    test('B2C OTHER_WORKS still requires vehicle photos (backend contract)', () {
      final reqs = TripEvidenceRequirements.forTrip(
        sampleTrip(
          entityType: TripEntityType.b2c,
          category: TripCategory.otherWorks,
          b2cType: TripB2cType.roundTrip,
          otpRequired: false,
        ),
      );

      expect(reqs.requiresVehiclePhotos, isTrue);
      expect(reqs.requiresCustomChecklist, isFalse);
      expect(reqs.requiresOtpOnClose, isTrue);
    });
  });
}
