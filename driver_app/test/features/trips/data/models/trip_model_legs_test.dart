import 'package:driver_app/features/trips/data/models/trip_model.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('parses nested legs on vehicle change parent', () {
    final model = TripModel.fromJson({
      'id': 'parent-1',
      'code': 'HD-VC-1',
      'driverId': 'driver-1',
      'status': 'ongoing',
      'scheduledAt': '2026-10-12T05:00:00.000Z',
      'pickup': {'latitude': 1.0, 'longitude': 2.0},
      'destination': {'latitude': 3.0, 'longitude': 4.0},
      'category': 'VEHICLE_CHANGE',
      'legs': [
        {
          'id': 'leg-1',
          'code': 'L1',
          'legIndex': 1,
          'status': 'closed',
          'pickup': {'latitude': 1.0, 'longitude': 2.0},
          'destination': {'latitude': 1.5, 'longitude': 2.5},
          'pickupAddress': 'A',
          'dropAddress': 'B',
          'vehicleNeeded': 'V1',
          'otpRequired': true,
        },
        {
          'id': 'leg-2',
          'code': 'L2',
          'legIndex': 2,
          'status': 'assigned',
          'pickup': {'latitude': 1.5, 'longitude': 2.5},
          'destination': {'latitude': 3.0, 'longitude': 4.0},
          'pickupAddress': 'B',
          'dropAddress': 'C',
          'vehicleNeeded': 'V2',
        },
      ],
    });

    expect(model.category, TripCategory.vehicleChange);
    expect(model.legs, hasLength(2));
    expect(model.legs[0].status, TripStatus.closed);
    expect(model.legs[1].status, TripStatus.assigned);

    final entity = model.toEntity();
    expect(entity.legs, hasLength(2));
    expect(entity.legs.first.id, 'leg-1');
  });
}
