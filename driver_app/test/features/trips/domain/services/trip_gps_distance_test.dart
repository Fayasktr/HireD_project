import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/services/trip_gps_distance.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  group('TripGpsDistance.startToEndKm', () {
    test('returns null when start or end is missing', () {
      expect(
        TripGpsDistance.startToEndKm(
          start: null,
          end: const TripLocation(latitude: 10, longitude: 76),
        ),
        isNull,
      );
      expect(
        TripGpsDistance.startToEndKm(
          start: const TripLocation(latitude: 10, longitude: 76),
          end: null,
        ),
        isNull,
      );
    });

    test('returns 0 for identical coordinates', () {
      const point = TripLocation(latitude: 9.9772, longitude: 76.2756);
      expect(
        TripGpsDistance.startToEndKm(start: point, end: point),
        0,
      );
    });

    test('computes rounded haversine km between distinct points', () {
      const start = TripLocation(latitude: 9.9772, longitude: 76.2756);
      const end = TripLocation(latitude: 10.0067, longitude: 76.3626);

      final km = TripGpsDistance.startToEndKm(start: start, end: end);

      expect(km, isNotNull);
      expect(km!, greaterThan(9));
      expect(km, lessThan(12));
      expect(km.toStringAsFixed(2), km.toString());
    });
  });

  group('CloseTripRequest gpsDistanceKm payload', () {
    test('includes non-null start-to-end gpsDistanceKm in JSON', () {
      const start = TripLocation(latitude: 9.9772, longitude: 76.2756);
      const end = TripLocation(latitude: 10.0067, longitude: 76.3626);
      final gpsKm = TripGpsDistance.startToEndKm(start: start, end: end);

      final json = CloseTripRequest(
        endOdometerReading: 1010,
        endOdometerPhotoPath: 'trip-evidence/d/t/photo',
        gpsDistanceKm: gpsKm,
        gpsSignalPoor: false,
        location: end,
      ).toJson();

      expect(gpsKm, isNotNull);
      expect(json['gpsDistanceKm'], gpsKm);
      expect(json.containsKey('gpsSignalPoor'), isFalse);
    });

    test('omits gpsDistanceKm and sets gpsSignalPoor when points missing', () {
      final json = const CloseTripRequest(
        endOdometerReading: 1010,
        endOdometerPhotoPath: 'trip-evidence/d/t/photo',
        gpsDistanceKm: null,
        gpsSignalPoor: true,
      ).toJson();

      expect(json.containsKey('gpsDistanceKm'), isFalse);
      expect(json['gpsSignalPoor'], isTrue);
    });

    test('includes close vehiclePhotos object keys when provided', () {
      final json = CloseTripRequest(
        endOdometerReading: 1010,
        endOdometerPhotoPath: 'trip-evidence/d/t/end',
        vehiclePhotos: sampleVehiclePhotos,
      ).toJson();

      expect(json['vehiclePhotos'], sampleVehiclePhotos.toJson());
    });
  });
}
