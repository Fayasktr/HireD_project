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

  group('profile picture upload-url', () {
    test(
        'POSTs contentType to /driver-onboarding/profile-picture/upload-url',
        () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'objectKey': 'driver-profile-images/d1/u1',
              'uploadUrl': 'https://s3.example/upload',
              'expiresAt': '2026-10-23T12:00:00.000Z',
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      final session = await OnboardingRemoteDataSourceImpl(client: client)
          .requestProfilePhotoUploadUrl(
        token: 'onboarding-token',
        contentType: 'image/jpeg',
      );

      expect(session.objectKey, 'driver-profile-images/d1/u1');
      expect(session.uploadUrl, 'https://s3.example/upload');
      expect(captured!.method, 'POST');
      expect(
        captured!.url.path,
        endsWith('/driver-onboarding/profile-picture/upload-url'),
      );
      expect(captured!.headers['Authorization'], 'Bearer onboarding-token');
      final body = jsonDecode(captured!.body) as Map<String, dynamic>;
      expect(body, {'contentType': 'image/jpeg'});
    });
  });

  group('profile picture complete', () {
    test('POSTs only objectKey and returns profileImageUrl', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'success': true,
            'message': 'Profile picture updated',
            'data': {
              'profileImageUrl':
                  'https://hired-driver-profile.s3.ap-south-1.amazonaws.com/x.jpg',
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      final url = await OnboardingRemoteDataSourceImpl(client: client)
          .completeProfilePhotoUpload(
        token: 'onboarding-token',
        objectKey: 'driver-profile-images/d1/u1',
      );

      expect(
        url,
        'https://hired-driver-profile.s3.ap-south-1.amazonaws.com/x.jpg',
      );
      expect(captured!.method, 'POST');
      expect(
        captured!.url.path,
        endsWith('/driver-onboarding/profile-picture/complete'),
      );
      expect(captured!.headers['Authorization'], 'Bearer onboarding-token');
      final body = jsonDecode(captured!.body) as Map<String, dynamic>;
      expect(body, {'objectKey': 'driver-profile-images/d1/u1'});
    });

    test('throws UnauthorizedException on 401', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({'message': 'Unauthorized'}),
          401,
          headers: {'content-type': 'application/json'},
        ),
      );

      expect(
        () => OnboardingRemoteDataSourceImpl(client: client)
            .completeProfilePhotoUpload(
          token: 'bad',
          objectKey: 'driver-profile-images/d1/u1',
        ),
        throwsA(isA<UnauthorizedException>()),
      );
    });
  });
}
