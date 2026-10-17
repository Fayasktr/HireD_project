import 'package:driver_app/features/trips/domain/validators/trip_otp_validator.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const validator = TripOtpValidator();

  // Rule 12
  test('should disable submit when OTP is empty', () {
    expect(validator.canSubmit(''), isFalse);
  });

  test('should disable submit when OTP has fewer than 6 digits', () {
    expect(validator.canSubmit('12345'), isFalse);
  });

  test('should disable submit when OTP has more than 6 digits', () {
    expect(validator.canSubmit('1234567'), isFalse);
  });

  test('should disable submit when OTP contains letters', () {
    expect(validator.canSubmit('12ab56'), isFalse);
  });

  test('should enable submit when OTP is exactly 6 digits', () {
    expect(validator.canSubmit('123456'), isTrue);
  });
}
