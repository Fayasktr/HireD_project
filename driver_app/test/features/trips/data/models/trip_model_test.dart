import 'package:driver_app/features/concern/domain/entities/concern_status.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/trips/data/models/trip_model.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  Map<String, dynamic> baseJson({Object? latestConcern}) {
    return {
      'id': 'trip-1',
      'code': 'HD-1',
      'driverId': 'driver-1',
      'status': 'assigned',
      'scheduledAt': '2026-10-17T03:30:00.000Z',
      'scheduledLabel': 'Tomorrow · 9:00 AM',
      'isToday': false,
      'startLocked': true,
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
      'latestConcern': latestConcern,
    };
  }

  test('should parse PENDING_REVIEW latestConcern', () {
    final model = TripModel.fromJson(
      baseJson(
        latestConcern: {
          'id': 'con-1',
          'tripId': 'trip-1',
          'type': 'PRE_TRIP',
          'reason': 'VEHICLE_ISSUE',
          'description': 'Engine issue',
          'status': 'PENDING_REVIEW',
          'createdAt': '2026-10-16T18:16:47.775Z',
          'location': null,
        },
      ),
    );

    expect(model.concernPending, isTrue);
    expect(model.latestConcern?.status, ConcernStatus.pendingReview);
    expect(model.latestConcern?.type, ConcernType.preTrip);
    expect(model.latestConcern?.reason, 'VEHICLE_ISSUE');
    expect(model.toEntity().concernPending, isTrue);
  });

  test('should parse APPROVED latestConcern with remark', () {
    final model = TripModel.fromJson(
      baseJson(
        latestConcern: {
          'id': 'con-2',
          'tripId': 'trip-1',
          'type': 'EMERGENCY',
          'reason': 'ACCIDENT',
          'description': 'Car hit a bus.',
          'status': 'APPROVED',
          'remark': 'Reviewed and approved by operations.',
          'createdAt': '2026-10-16T18:32:02.768Z',
          'location': null,
        },
      ),
    );

    expect(model.concernPending, isFalse);
    expect(model.latestConcern?.status, ConcernStatus.approved);
    expect(model.latestConcern?.type, ConcernType.emergency);
    expect(model.latestConcern?.reason, 'ACCIDENT');
    expect(
      model.latestConcern?.remark,
      'Reviewed and approved by operations.',
    );
  });

  test('should clear latestConcern when null', () {
    final model = TripModel.fromJson(baseJson(latestConcern: null));

    expect(model.latestConcern, isNull);
    expect(model.concernPending, isFalse);
  });

  test('should parse REJECTED latestConcern', () {
    final model = TripModel.fromJson(
      baseJson(
        latestConcern: {
          'id': 'con-1',
          'tripId': 'trip-1',
          'type': 'PRE_TRIP',
          'reason': 'VEHICLE_ISSUE',
          'description': 'Engine issue',
          'status': 'REJECTED',
          'remark': 'Please continue with the trip.',
          'createdAt': '2026-10-16T18:16:47.775Z',
        },
      ),
    );

    expect(model.concernPending, isFalse);
    expect(model.latestConcern?.status, ConcernStatus.rejected);
  });

  test('should fall back to pending stub when concernPending bool is used', () {
    final json = baseJson();
    json.remove('latestConcern');
    json['concernPending'] = true;

    final model = TripModel.fromJson(json);

    expect(model.concernPending, isTrue);
    expect(model.latestConcern?.status, ConcernStatus.pendingReview);
  });
}
