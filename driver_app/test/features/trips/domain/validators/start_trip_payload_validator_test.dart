import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/handover_checklist.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/vehicle_photo_set.dart';
import 'package:driver_app/features/trips/domain/validators/start_trip_payload_validator.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  const validator = StartTripPayloadValidator();

  test('DELIVERY happy path with vehicle photos', () {
    final error = validator.validate(
      sampleTrip(category: TripCategory.delivery),
      sampleStartRequest(),
    );
    expect(error, isNull);
  });

  test('rejects missing vehicle photos for DELIVERY', () {
    final error = validator.validate(
      sampleTrip(category: TripCategory.delivery),
      sampleStartRequest(vehiclePhotos: null),
    );
    expect(error, contains('Vehicle photos'));
  });

  test('rejects incomplete vehicle photos', () {
    final error = validator.validate(
      sampleTrip(),
      sampleStartRequest(
        vehiclePhotos: const VehiclePhotoSet(
          front: 'f',
          back: '',
          left: 'l',
          right: 'r',
        ),
      ),
    );
    expect(error, contains('Vehicle photos'));
  });

  test('VEHICLE_CHANGE rejects handover when keyHandoverConfirmed is false', () {
    final error = validator.validate(
      sampleTrip(category: TripCategory.vehicleChange),
      sampleStartRequest(
        secondaryVehiclePhotos: sampleVehiclePhotos,
        handoverChecklist: const HandoverChecklist(
          keyHandoverConfirmed: false,
        ),
      ),
    );
    expect(error, contains('Key handover'));
  });

  test('VEHICLE_CHANGE happy path', () {
    final error = validator.validate(
      sampleTrip(category: TripCategory.vehicleChange),
      sampleStartRequest(
        secondaryVehiclePhotos: sampleVehiclePhotos,
        handoverChecklist: const HandoverChecklist(
          keyHandoverConfirmed: true,
          notes: 'Keys with supervisor',
        ),
      ),
    );
    expect(error, isNull);
  });

  test('OTHER_WORKS can start with incomplete required checklist', () {
    // New API: checklist is completed during the trip; required steps are
    // enforced at final close, not at start.
    final trip = sampleTrip(
      category: TripCategory.otherWorks,
      customChecklistConfig: const [
        CustomChecklistConfigItem(
          id: 'a',
          label: 'Task A',
          required: true,
        ),
        CustomChecklistConfigItem(
          id: 'b',
          label: 'Task B',
          required: false,
        ),
      ],
    );

    final error = validator.validate(
      trip,
      sampleStartRequest(
        vehiclePhotos: null,
        customChecklistItems: const [
          CustomChecklistItemCompletion(
            id: 'a',
            label: 'Task A',
            completed: false,
          ),
        ],
      ),
    );
    expect(error, isNull);
    expect(
      validator.validate(trip, sampleStartRequest(vehiclePhotos: null)),
      isNull,
    );
  });

  test('OTHER_WORKS happy path without vehicle photos', () {
    final trip = sampleTrip(
      category: TripCategory.otherWorks,
      customChecklistConfig: const [
        CustomChecklistConfigItem(id: 'a', label: 'Task A', required: true),
      ],
    );

    final error = validator.validate(
      trip,
      sampleStartRequest(
        vehiclePhotos: null,
        customChecklistItems: const [
          CustomChecklistItemCompletion(
            id: 'a',
            label: 'Task A',
            completed: true,
          ),
        ],
      ),
    );
    expect(error, isNull);
  });

  test('OTHER_WORKS typed checklist validates photo, number, text, optional', () {
    final trip = sampleTrip(
      category: TripCategory.otherWorks,
      customChecklistConfig: const [
        CustomChecklistConfigItem(
          id: 'chk-1',
          label: 'Confirm tank cap',
          type: CustomChecklistItemType.checkbox,
          required: true,
        ),
        CustomChecklistConfigItem(
          id: 'chk-2',
          label: 'Upload fuel bill photo',
          type: CustomChecklistItemType.photo,
          required: true,
        ),
        CustomChecklistConfigItem(
          id: 'chk-3',
          label: 'Liters filled',
          type: CustomChecklistItemType.number,
          required: true,
        ),
        CustomChecklistConfigItem(
          id: 'chk-4',
          label: 'Attendant name',
          type: CustomChecklistItemType.text,
          required: false,
        ),
      ],
    );

    // Missing photoPath on completed photo item.
    expect(
      validator.validate(
        trip,
        sampleStartRequest(
          vehiclePhotos: null,
          customChecklistItems: const [
            CustomChecklistItemCompletion(
              id: 'chk-1',
              label: 'Confirm tank cap',
              type: CustomChecklistItemType.checkbox,
              completed: true,
            ),
            CustomChecklistItemCompletion(
              id: 'chk-2',
              label: 'Upload fuel bill photo',
              type: CustomChecklistItemType.photo,
              completed: true,
              photoPath: '   ',
            ),
            CustomChecklistItemCompletion(
              id: 'chk-3',
              label: 'Liters filled',
              type: CustomChecklistItemType.number,
              completed: true,
              value: 25.5,
            ),
          ],
        ),
      ),
      contains('checklist'),
    );

    // Non-finite number rejected.
    expect(
      validator.validate(
        trip,
        sampleStartRequest(
          vehiclePhotos: null,
          customChecklistItems: const [
            CustomChecklistItemCompletion(
              id: 'chk-1',
              label: 'Confirm tank cap',
              type: CustomChecklistItemType.checkbox,
              completed: true,
            ),
            CustomChecklistItemCompletion(
              id: 'chk-2',
              label: 'Upload fuel bill photo',
              type: CustomChecklistItemType.photo,
              completed: true,
              photoPath: '/bill.jpg',
            ),
            CustomChecklistItemCompletion(
              id: 'chk-3',
              label: 'Liters filled',
              type: CustomChecklistItemType.number,
              completed: true,
              value: double.nan,
            ),
          ],
        ),
      ),
      contains('checklist'),
    );

    // Whitespace-only optional text marked completed is rejected.
    expect(
      validator.validate(
        trip,
        sampleStartRequest(
          vehiclePhotos: null,
          customChecklistItems: const [
            CustomChecklistItemCompletion(
              id: 'chk-1',
              label: 'Confirm tank cap',
              type: CustomChecklistItemType.checkbox,
              completed: true,
            ),
            CustomChecklistItemCompletion(
              id: 'chk-2',
              label: 'Upload fuel bill photo',
              type: CustomChecklistItemType.photo,
              completed: true,
              photoPath: '/bill.jpg',
            ),
            CustomChecklistItemCompletion(
              id: 'chk-3',
              label: 'Liters filled',
              type: CustomChecklistItemType.number,
              completed: true,
              value: 0,
            ),
            CustomChecklistItemCompletion(
              id: 'chk-4',
              label: 'Attendant name',
              type: CustomChecklistItemType.text,
              completed: true,
              value: '   ',
            ),
          ],
        ),
      ),
      contains('checklist'),
    );

    // Valid with optional text left uncompleted.
    expect(
      validator.validate(
        trip,
        sampleStartRequest(
          vehiclePhotos: null,
          customChecklistItems: const [
            CustomChecklistItemCompletion(
              id: 'chk-1',
              label: 'Confirm tank cap',
              type: CustomChecklistItemType.checkbox,
              completed: true,
            ),
            CustomChecklistItemCompletion(
              id: 'chk-2',
              label: 'Upload fuel bill photo',
              type: CustomChecklistItemType.photo,
              completed: true,
              photoPath: '/bill.jpg',
            ),
            CustomChecklistItemCompletion(
              id: 'chk-3',
              label: 'Liters filled',
              type: CustomChecklistItemType.number,
              completed: true,
              value: 25.5,
            ),
            CustomChecklistItemCompletion(
              id: 'chk-4',
              label: 'Attendant name',
              type: CustomChecklistItemType.text,
              completed: false,
            ),
          ],
        ),
      ),
      isNull,
    );
  });

  test('OTHER_WORKS allows omitted customChecklistItems when all items optional',
      () {
    final trip = sampleTrip(
      category: TripCategory.otherWorks,
      customChecklistConfig: const [
        CustomChecklistConfigItem(
          id: 'opt-text',
          label: 'Notes',
          type: CustomChecklistItemType.text,
          required: false,
        ),
      ],
    );

    final error = validator.validate(
      trip,
      sampleStartRequest(vehiclePhotos: null, customChecklistItems: null),
    );
    expect(error, isNull);
  });

  test('rejects odometer with more than 2 decimals', () {
    final error = validator.validate(
      sampleTrip(),
      sampleStartRequest(startOdometerReading: 12.345),
    );
    expect(error, contains('odometer'));
  });

  test('rejects negative odometer', () {
    final error = validator.validate(
      sampleTrip(),
      sampleStartRequest(startOdometerReading: -1),
    );
    expect(error, contains('odometer'));
  });
}
