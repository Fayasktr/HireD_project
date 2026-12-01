import 'package:driver_app/features/trips/data/datasources/dummy_trip_remote_datasource.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/start_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/entities/vehicle_photo_set.dart';
import 'package:flutter_test/flutter_test.dart';

const _photos = VehiclePhotoSet(
  front: 'f.jpg',
  back: 'b.jpg',
  left: 'l.jpg',
  right: 'r.jpg',
);

void main() {
  test('dummy VC seed is a parent with two assigned legs', () async {
    final ds = DummyTripRemoteDataSource();
    final trips = await ds.fetchDriverTrips();
    final vc = trips.firstWhere((t) => t.category == TripCategory.vehicleChange);

    expect(vc.parentTripId, isNull);
    expect(vc.legs, hasLength(2));
    expect(vc.legs.every((l) => l.status == TripStatus.assigned), isTrue);
  });

  test('Leg1 flagged close holds parent and asks for explanation', () async {
    final ds = DummyTripRemoteDataSource();
    final trips = await ds.fetchDriverTrips();
    final vc = trips.firstWhere((t) => t.category == TripCategory.vehicleChange);
    final leg1 = vc.legs.firstWhere((l) => l.legIndex == 1);

    await ds.startTrip(
      tripId: leg1.id,
      request: const StartTripRequest(
        selfiePath: 'trip-start-selfies/dummy/leg1/key',
        startOdometerReading: 100,
        startOdometerPhotoPath: 'start.jpg',
        vehiclePhotos: _photos,
      ),
    );

    final close = await ds.closeTrip(
      tripId: leg1.id,
      request: const CloseTripRequest(
        endOdometerReading: 120,
        endOdometerPhotoPath: 'end.jpg',
        vehiclePhotos: _photos,
        otp: '123456',
        confirmZeroExpenses: true,
        gpsDistanceKm: null,
        gpsSignalPoor: true,
      ),
    );

    expect(close.explanationRequired, isTrue);
    expect(close.payoutHoldStatus, TripPayoutHoldStatus.held);
    expect(close.trip.status, TripStatus.ongoing);
    expect(close.trip.legs.firstWhere((l) => l.legIndex == 1).status, TripStatus.closed);
    expect(close.trip.legs.firstWhere((l) => l.legIndex == 2).status, TripStatus.assigned);
  });

  test('Leg1 held + Leg2 clear still keeps parent held after exchange ends', () async {
    final ds = DummyTripRemoteDataSource();
    final trips = await ds.fetchDriverTrips();
    final vc = trips.firstWhere((t) => t.category == TripCategory.vehicleChange);
    final leg1 = vc.legs.firstWhere((l) => l.legIndex == 1);
    final leg2 = vc.legs.firstWhere((l) => l.legIndex == 2);

    await ds.startTrip(
      tripId: leg1.id,
      request: const StartTripRequest(
        selfiePath: 'trip-start-selfies/dummy/leg1/key',
        startOdometerReading: 100,
        startOdometerPhotoPath: 'start1.jpg',
        vehiclePhotos: _photos,
      ),
    );
    await ds.closeTrip(
      tripId: leg1.id,
      request: const CloseTripRequest(
        endOdometerReading: 120,
        endOdometerPhotoPath: 'end1.jpg',
        vehiclePhotos: _photos,
        otp: '123456',
        confirmZeroExpenses: true,
        gpsSignalPoor: true,
      ),
    );

    await ds.startTrip(
      tripId: leg2.id,
      request: const StartTripRequest(
        selfiePath: 'trip-start-selfies/dummy/leg2/key',
        startOdometerReading: 200,
        startOdometerPhotoPath: 'start2.jpg',
        vehiclePhotos: _photos,
      ),
    );
    final close2 = await ds.closeTrip(
      tripId: leg2.id,
      request: const CloseTripRequest(
        endOdometerReading: 210,
        endOdometerPhotoPath: 'end2.jpg',
        vehiclePhotos: _photos,
        otp: '123456',
        confirmZeroExpenses: true,
        gpsDistanceKm: 10,
        gpsSignalPoor: false,
      ),
    );

    expect(close2.trip.status, TripStatus.closed);
    expect(close2.trip.legs.every((l) => l.status == TripStatus.closed), isTrue);
    expect(close2.payoutHoldStatus, TripPayoutHoldStatus.held);
    expect(close2.walletCreditAmount, 0);
  });
}
