import 'dart:convert';

import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_remote_datasource.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

const _sampleAddress = DriverResidentialAddress(
  sameAsPermanent: true,
  permanent: ResidentialAddressFields(
    houseName: 'Rose Villa',
    addressLine: 'MG Road',
    district: 'Ernakulam',
    state: 'Kerala',
    pinCode: '682030',
  ),
  current: ResidentialAddressFields(
    houseName: 'Rose Villa',
    addressLine: 'MG Road',
    district: 'Ernakulam',
    state: 'Kerala',
    pinCode: '682030',
  ),
);

Map<String, dynamic> _successBody() => {
      'status': 'success',
      'data': {
        'sameAsPermanent': true,
        'permanent': {
          'houseName': 'Rose Villa',
          'addressLine': 'MG Road',
          'district': 'Ernakulam',
          'state': 'Kerala',
          'pinCode': '682030',
        },
        'current': {
          'houseName': 'Rose Villa',
          'addressLine': 'MG Road',
          'district': 'Ernakulam',
          'state': 'Kerala',
          'pinCode': '682030',
        },
        'updatedAt': '2026-11-27T14:30:00.000Z',
      },
    };

void main() {
  setUpAll(() {
    dotenv.loadFromString(
      envString: 'API_BASE_URL=https://api.test/api/v1',
    );
  });

  group('PUT /driver-onboarding/profile/address', () {
    test('sends upsert body with onboarding bearer', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode(_successBody()),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      final model = await OnboardingRemoteDataSourceImpl(client: client)
          .saveResidentialAddress(
        token: 'onboard-token',
        address: _sampleAddress,
      );

      expect(captured!.method, 'PUT');
      expect(
        captured!.url.path,
        endsWith('/driver-onboarding/profile/address'),
      );
      expect(captured!.headers['Authorization'], 'Bearer onboard-token');
      final body = jsonDecode(captured!.body) as Map<String, dynamic>;
      expect(body['sameAsPermanent'], isTrue);
      expect(body.containsKey('current'), isFalse);
      expect(model.entity.permanent.pinCode, '682030');
    });

    test('throws ConflictException on 409', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({'message': 'Onboarding details cannot be changed'}),
          409,
          headers: {'content-type': 'application/json'},
        ),
      );

      expect(
        () => OnboardingRemoteDataSourceImpl(client: client)
            .saveResidentialAddress(
          token: 'onboard-token',
          address: _sampleAddress,
        ),
        throwsA(isA<ConflictException>()),
      );
    });
  });

  group('GET /driver-onboarding/profile/address', () {
    test('returns parsed address envelope', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode(_successBody()),
          200,
          headers: {'content-type': 'application/json'},
        ),
      );

      final model = await OnboardingRemoteDataSourceImpl(client: client)
          .getResidentialAddress(token: 'onboard-token');

      expect(model.entity.sameAsPermanent, isTrue);
      expect(model.entity.permanent.houseName, 'Rose Villa');
    });

    test('throws NotFoundException on 404', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({
            'message': 'Residential address has not been saved yet.',
          }),
          404,
          headers: {'content-type': 'application/json'},
        ),
      );

      expect(
        () => OnboardingRemoteDataSourceImpl(client: client)
            .getResidentialAddress(token: 'onboard-token'),
        throwsA(isA<NotFoundException>()),
      );
    });
  });
}
