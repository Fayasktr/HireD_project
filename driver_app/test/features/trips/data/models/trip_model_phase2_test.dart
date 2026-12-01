import 'package:driver_app/features/trips/data/models/trip_model.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/trip_b2c_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  Map<String, dynamic> baseJson({
    String? entityType,
    String? category,
    Object? b2cType = 'omit',
    bool? otpRequired,
    Object? customChecklistConfig = 'omit',
    Object? startOdometerReading = 'omit',
    Object? endOdometerReading = 'omit',
    String? payoutHoldStatus,
  }) {
    return {
      'id': 'trip-1',
      'code': 'HD-1',
      'driverId': 'driver-1',
      'status': 'assigned',
      'scheduledAt': '2026-10-17T03:30:00.000Z',
      'scheduledLabel': 'Tomorrow · 9:00 AM',
      'isToday': false,
      'pickup': {'latitude': 9.99, 'longitude': 76.3},
      'destination': {'latitude': 10.04, 'longitude': 76.33},
      'pickupAddress': 'Pickup',
      'dropAddress': 'Drop',
      'company': 'HireD',
      'vehicleNeeded': 'Mini Truck',
      'distanceKm': 10.6,
      'etaMinutes': 35,
      'contactName': 'Nisha',
      'contactPhone': '+919000000010',
      'contactCompanyLabel': 'HireD',
      'entityType': ?entityType,
      'category': ?category,
      if (b2cType != 'omit') 'b2cType': b2cType,
      'otpRequired': ?otpRequired,
      if (customChecklistConfig != 'omit')
        'customChecklistConfig': customChecklistConfig,
      if (startOdometerReading != 'omit')
        'startOdometerReading': startOdometerReading,
      if (endOdometerReading != 'omit')
        'endOdometerReading': endOdometerReading,
      'payoutHoldStatus': ?payoutHoldStatus,
    };
  }

  test('parses B2B delivery defaults when classification omitted', () {
    final trip = TripModel.fromJson(baseJson()).toEntity();

    expect(trip.entityType, TripEntityType.b2b);
    expect(trip.category, TripCategory.delivery);
    expect(trip.b2cType, isNull);
    expect(trip.otpRequired, isTrue);
    expect(trip.customChecklistConfig, isNull);
    expect(trip.payoutHoldStatus, TripPayoutHoldStatus.none);
  });

  test('parses B2C round trip classification', () {
    final trip = TripModel.fromJson(
      baseJson(
        entityType: 'B2C',
        category: 'DELIVERY',
        b2cType: 'ROUND_TRIP',
        otpRequired: true,
      ),
    ).toEntity();

    expect(trip.entityType, TripEntityType.b2c);
    expect(trip.b2cType, TripB2cType.roundTrip);
    expect(trip.isB2c, isTrue);
  });

  test('parses RETURN / VEHICLE_CHANGE / OTHER_WORKS categories', () {
    expect(
      TripModel.fromJson(baseJson(category: 'RETURN')).toEntity().category,
      TripCategory.returnTrip,
    );
    expect(
      TripModel.fromJson(baseJson(category: 'VEHICLE_CHANGE'))
          .toEntity()
          .category,
      TripCategory.vehicleChange,
    );
    expect(
      TripModel.fromJson(baseJson(category: 'OTHER_WORKS', otpRequired: false))
          .toEntity()
          .otpRequired,
      isFalse,
    );
  });

  test('parses customChecklistConfig rows', () {
    final trip = TripModel.fromJson(
      baseJson(
        category: 'OTHER_WORKS',
        otpRequired: false,
        customChecklistConfig: [
          {'id': 'fuel', 'label': 'Fuel topped', 'required': true},
          {'id': 'wash', 'label': 'Wash done', 'required': false},
        ],
      ),
    ).toEntity();

    expect(trip.customChecklistConfig, hasLength(2));
    expect(trip.customChecklistConfig!.first.id, 'fuel');
    expect(trip.customChecklistConfig!.first.required, isTrue);
    expect(trip.customChecklistConfig!.last.required, isFalse);
  });

  test('parses OTHER_WORKS workType', () {
    final trip = TripModel.fromJson({
      ...baseJson(category: 'OTHER_WORKS', otpRequired: false),
      'workType': 'Service Center Drop & Inspection',
    }).toEntity();

    expect(trip.workType, 'Service Center Drop & Inspection');
  });

  test('parses odometer and payout hold fields', () {
    final trip = TripModel.fromJson(
      baseJson(
        startOdometerReading: 42100.5,
        endOdometerReading: '42180.0',
        payoutHoldStatus: 'HELD',
      ),
    ).toEntity();

    expect(trip.startOdometerReading, 42100.5);
    expect(trip.endOdometerReading, 42180.0);
    expect(trip.payoutHoldStatus, TripPayoutHoldStatus.held);
  });

  test('ignores unknown category/entityType with safe defaults', () {
    final trip = TripModel.fromJson(
      baseJson(entityType: 'WEIRD', category: 'NOPE', b2cType: 'X'),
    ).toEntity();

    expect(trip.entityType, TripEntityType.b2b);
    expect(trip.category, TripCategory.delivery);
    expect(trip.b2cType, isNull);
  });

  test('null customChecklistConfig stays null', () {
    final trip = TripModel.fromJson(
      baseJson(customChecklistConfig: null),
    ).toEntity();
    expect(trip.customChecklistConfig, isNull);
  });

  test('serializes CustomChecklistItemCompletion per step type', () {
    const checkbox = CustomChecklistItemCompletion(
      id: 'chk-1',
      label: 'Confirm tank cap',
      type: CustomChecklistItemType.checkbox,
      completed: true,
    );
    const photo = CustomChecklistItemCompletion(
      id: 'chk-2',
      label: 'Upload fuel bill photo',
      type: CustomChecklistItemType.photo,
      completed: true,
      photoPath: 'trip-evidence/drv/t1/uuid-1',
    );
    const number = CustomChecklistItemCompletion(
      id: 'chk-3',
      label: 'Liters filled',
      type: CustomChecklistItemType.number,
      completed: true,
      value: 25.5,
    );
    const text = CustomChecklistItemCompletion(
      id: 'chk-4',
      label: 'Attendant name',
      type: CustomChecklistItemType.text,
      completed: false,
    );

    expect(checkbox.toJson(), {
      'id': 'chk-1',
      'label': 'Confirm tank cap',
      'type': 'checkbox',
      'completed': true,
    });
    expect(photo.toJson(), {
      'id': 'chk-2',
      'label': 'Upload fuel bill photo',
      'type': 'photo',
      'completed': true,
      'photoPath': 'trip-evidence/drv/t1/uuid-1',
    });
    expect(number.toJson(), {
      'id': 'chk-3',
      'label': 'Liters filled',
      'type': 'number',
      'completed': true,
      'value': 25.5,
    });
    expect(text.toJson(), {
      'id': 'chk-4',
      'label': 'Attendant name',
      'type': 'text',
      'completed': false,
    });
  });
}
