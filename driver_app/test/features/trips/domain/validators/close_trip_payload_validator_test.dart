import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/validators/close_trip_payload_validator.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  const validator = CloseTripPayloadValidator();

  test('accepts clean close with OTP for DELIVERY', () {
    final error = validator.validate(
      sampleTrip(startOdometerReading: 1000),
      sampleCloseRequest(),
    );
    expect(error, isNull);
  });

  test('requires OTP for RETURN', () {
    final error = validator.validate(
      sampleTrip(
        category: TripCategory.returnTrip,
        startOdometerReading: 1000,
      ),
      sampleCloseRequest(otp: null),
    );
    expect(error, contains('OTP'));
  });

  test('OTHER_WORKS without otpRequired skips OTP', () {
    final error = validator.validate(
      sampleTrip(
        category: TripCategory.otherWorks,
        otpRequired: false,
        startOdometerReading: 1000,
      ),
      sampleCloseRequest(otp: null),
    );
    expect(error, isNull);
  });

  test('allows close without explanation when gpsSignalPoor (server decides)', () {
    final error = validator.validate(
      sampleTrip(startOdometerReading: 1000),
      sampleCloseRequest(
        gpsSignalPoor: true,
        driverExplanation: null,
      ),
    );
    expect(error, isNull);
  });

  test('rejects missing end odometer photo', () {
    final error = validator.validate(
      sampleTrip(startOdometerReading: 1000),
      sampleCloseRequest(endOdometerPhotoPath: '  '),
    );
    expect(error, contains('odometer photo'));
  });

  test('rejects end odometer equal to start', () {
    final error = validator.validate(
      sampleTrip(startOdometerReading: 1000),
      sampleCloseRequest(endOdometerReading: 1000),
    );
    expect(error, isNotNull);
    expect(error, contains('same'));
  });

  test('allows end odometer below start', () {
    final error = validator.validate(
      sampleTrip(startOdometerReading: 1000),
      sampleCloseRequest(endOdometerReading: 999),
    );
    expect(error, isNull);
  });

  test('allows end odometer above start', () {
    final error = validator.validate(
      sampleTrip(startOdometerReading: 1000),
      sampleCloseRequest(endOdometerReading: 1010),
    );
    expect(error, isNull);
  });

  test('zero expenses confirm is a passthrough flag (no client reject)', () {
    final error = validator.validate(
      sampleTrip(startOdometerReading: 1000),
      sampleCloseRequest(confirmZeroExpenses: true),
    );
    expect(error, isNull);
    expect(
      sampleCloseRequest(confirmZeroExpenses: true).toJson()['confirmZeroExpenses'],
      isTrue,
    );
  });

  test('stagedClose validates OTP when required and allows empty body when optional', () {
    const reqWithOtp = CloseTripRequest.stagedClose(otp: '123456');
    expect(validator.validate(sampleTrip(), reqWithOtp), isNull);
    expect(reqWithOtp.toJson(), {'otp': '123456'});

    expect(
      validator.validate(
        sampleTrip(),
        const CloseTripRequest.stagedClose(otp: '12'),
      ),
      contains('OTP'),
    );

    const optionalReq = CloseTripRequest.stagedClose();
    expect(
      validator.validate(
        sampleTrip(category: TripCategory.otherWorks, otpRequired: false),
        optionalReq,
      ),
      isNull,
    );
    expect(optionalReq.toJson(), isEmpty);
  });
}
