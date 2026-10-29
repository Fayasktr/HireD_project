import 'package:driver_app/features/authentication/data/models/register_result_model.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('parses onboardingToken and refreshToken from register payload', () {
    final model = RegisterResultModel.fromJson({
      'success': true,
      'message': 'Driver registration submitted',
      'timestamp': '2026-10-08T00:00:00.000Z',
      'data': {
        'driverId': 'driver-id',
        'status': 'PENDING',
        'nextStep': 'VEHICLE',
        'onboardingToken': 'eyJ.onboarding',
        'refreshToken': 'eyJ.refresh',
      },
    });

    expect(model.driverId, 'driver-id');
    expect(model.onboardingToken, 'eyJ.onboarding');
    expect(model.refreshToken, 'eyJ.refresh');
    expect(model.nextStep, 'VEHICLE');
  });

  test('defaults missing refreshToken to empty string', () {
    final model = RegisterResultModel.fromJson({
      'success': true,
      'message': 'ok',
      'data': {
        'driverId': 'driver-id',
        'status': 'PENDING',
        'nextStep': 'VEHICLE',
        'onboardingToken': 'eyJ.onboarding',
      },
    });

    expect(model.refreshToken, isEmpty);
  });
}
