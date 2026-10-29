import 'dart:convert';

import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_remote_datasource.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

void main() {
  setUpAll(() {
    dotenv.loadFromString(
      envString: 'API_BASE_URL=https://api.test/api/v1',
    );
  });

  group('saveVehicleDetails PUT /driver-onboarding/profile/vehicle', () {
    test('sends capability arrays with onboarding bearer token', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'success': true,
            'message': 'Vehicle details saved',
            'data': null,
            'timestamp': '2026-10-10T10:00:00.000Z',
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      await OnboardingRemoteDataSourceImpl(client: client).saveVehicleDetails(
        token: 'onboard-token',
        vehicleTypes: ['CAR', 'TRAVELLER'],
        fuelTypes: ['ELECTRIC', 'FUEL'],
        gearTypes: ['MANUAL', 'AUTOMATIC'],
      );

      expect(captured!.method, 'PUT');
      expect(
        captured!.url.path,
        endsWith('/driver-onboarding/profile/vehicle'),
      );
      expect(captured!.headers['Authorization'], 'Bearer onboard-token');
      expect(captured!.headers['Content-Type'], contains('application/json'));
      final body = jsonDecode(captured!.body) as Map<String, dynamic>;
      expect(body, {
        'vehicleTypes': ['CAR', 'TRAVELLER'],
        'fuelTypes': ['ELECTRIC', 'FUEL'],
        'gearTypes': ['MANUAL', 'AUTOMATIC'],
      });
      expect(body.containsKey('vehicleType'), isFalse);
      expect(body.containsKey('vehicleNumber'), isFalse);
      expect(body.containsKey('vehicleModel'), isFalse);
    });

    test('throws ConflictException on 409', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({'message': 'Application is no longer pending'}),
          409,
          headers: {'content-type': 'application/json'},
        ),
      );

      expect(
        () => OnboardingRemoteDataSourceImpl(client: client).saveVehicleDetails(
          token: 'onboard-token',
          vehicleTypes: ['VAN'],
          fuelTypes: ['FUEL'],
          gearTypes: ['MANUAL'],
        ),
        throwsA(isA<ConflictException>()),
      );
    });

    test('throws ServerException on 422', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({'message': 'Invalid vehicleTypes'}),
          422,
          headers: {'content-type': 'application/json'},
        ),
      );

      expect(
        () => OnboardingRemoteDataSourceImpl(client: client).saveVehicleDetails(
          token: 'onboard-token',
          vehicleTypes: ['UNKNOWN'],
          fuelTypes: ['FUEL'],
          gearTypes: ['MANUAL'],
        ),
        throwsA(isA<ServerException>()),
      );
    });

    test('throws UnauthorizedException on 401', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({'message': 'Session expired'}),
          401,
          headers: {'content-type': 'application/json'},
        ),
      );

      expect(
        () => OnboardingRemoteDataSourceImpl(client: client).saveVehicleDetails(
          token: 'bad-token',
          vehicleTypes: ['CAR'],
          fuelTypes: ['ELECTRIC'],
          gearTypes: ['AUTOMATIC'],
        ),
        throwsA(isA<UnauthorizedException>()),
      );
    });
  });
}
