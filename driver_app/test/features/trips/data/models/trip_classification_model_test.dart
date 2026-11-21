import 'package:driver_app/features/trips/data/models/trip_model.dart';
import 'package:driver_app/features/trips/domain/entities/trip_b2c_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  Map<String, dynamic> baseJson() {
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
    };
  }

  test('defaults entityType B2B, category DELIVERY, otpRequired true', () {
    final model = TripModel.fromJson(baseJson());
    final trip = model.toEntity();

    expect(trip.entityType, TripEntityType.b2b);
    expect(trip.category, TripCategory.delivery);
    expect(trip.b2cType, isNull);
    expect(trip.otpRequired, isTrue);
    expect(trip.customChecklistConfig, isNull);
    expect(trip.payoutHoldStatus, TripPayoutHoldStatus.none);
  });

  test('parses B2C ROUND_TRIP classification', () {
    final json = baseJson()
      ..['entityType'] = 'B2C'
      ..['category'] = 'DELIVERY'
      ..['b2cType'] = 'ROUND_TRIP'
      ..['otpRequired'] = true;

    final trip = TripModel.fromJson(json).toEntity();

    expect(trip.entityType, TripEntityType.b2c);
    expect(trip.b2cType, TripB2cType.roundTrip);
  });

  test('parses OTHER_WORKS customChecklistConfig', () {
    final json = baseJson()
      ..['category'] = 'OTHER_WORKS'
      ..['otpRequired'] = false
      ..['customChecklistConfig'] = [
        {'id': 'c1', 'label': 'Collect docs', 'required': true},
        {'id': 'c2', 'label': 'Optional note', 'required': false},
      ];

    final trip = TripModel.fromJson(json).toEntity();

    expect(trip.category, TripCategory.otherWorks);
    expect(trip.otpRequired, isFalse);
    expect(trip.customChecklistConfig, hasLength(2));
    expect(trip.customChecklistConfig!.first.id, 'c1');
    expect(trip.customChecklistConfig!.first.required, isTrue);
  });

  test('parses odometer / GPS / payout hold fields', () {
    final json = baseJson()
      ..['startOdometerReading'] = 1000.5
      ..['endOdometerReading'] = 1012.25
      ..['odometerDistanceKm'] = 11.75
      ..['gpsDistanceKm'] = 10
      ..['discrepancyPercent'] = 17.5
      ..['payoutHoldStatus'] = 'HELD'
      ..['walletCreditAmount'] = 200;

    final trip = TripModel.fromJson(json).toEntity();

    expect(trip.startOdometerReading, 1000.5);
    expect(trip.endOdometerReading, 1012.25);
    expect(trip.odometerDistanceKm, 11.75);
    expect(trip.gpsDistanceKm, 10);
    expect(trip.discrepancyPercent, 17.5);
    expect(trip.payoutHoldStatus, TripPayoutHoldStatus.held);
    expect(trip.walletCreditAmount, 200);
  });

  test('parses RETURN and VEHICLE_CHANGE categories', () {
    expect(
      TripModel.fromJson({...baseJson(), 'category': 'RETURN'})
          .toEntity()
          .category,
      TripCategory.returnTrip,
    );
    expect(
      TripModel.fromJson({...baseJson(), 'category': 'VEHICLE_CHANGE'})
          .toEntity()
          .category,
      TripCategory.vehicleChange,
    );
  });
}
