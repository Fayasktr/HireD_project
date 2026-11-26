import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:driver_app/features/profile/data/datasources/driver_profile_remote_data_source.dart';
import 'package:driver_app/features/profile/domain/entities/driver_account_status.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_side.dart';
import 'package:driver_app/features/profile/domain/entities/driver_type.dart';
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

  group('DriverProfileRemoteDataSourceImpl getPersonalInfo', () {
    test('should parse envelope data and authorize request', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'success': true,
            'statusCode': 200,
            'message': 'Driver personal information retrieved',
            'data': {
              'id': '1d52b7b5-4595-47b2-a31d-4b53f2503e89',
              'driverCode': 'DRV-1001',
              'fullName': 'Anjali Nair',
              'email': 'anjali@example.com',
              'phone': '+919876543210',
              'status': 'ACTIVE',
              'driverType': 'SALARIED',
              'createdAt': '2026-10-01T08:00:00.000Z',
              'updatedAt': '2026-10-18T09:30:00.000Z',
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      final ds = DriverProfileRemoteDataSourceImpl(client: client);
      final info = await ds.getPersonalInfo(accessToken: 'token-1');

      expect(info.driverCode, 'DRV-1001');
      expect(info.fullName, 'Anjali Nair');
      expect(info.email, 'anjali@example.com');
      expect(info.emailVerified, isFalse);
      expect(info.status, DriverAccountStatus.active);
      expect(info.driverType, DriverType.salaried);
      expect(captured!.url.path, endsWith('/driver/me/personal-info'));
      expect(captured!.headers['Authorization'], 'Bearer token-1');
    });

    test('should default missing driverType to commission', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({
            'data': {
              'id': 'id-1',
              'driverCode': 'DRV-1',
              'fullName': 'Test',
              'email': null,
              'phone': '+910000000000',
              'status': 'ACTIVE',
              'createdAt': '2026-10-01T08:00:00.000Z',
              'updatedAt': '2026-10-01T08:00:00.000Z',
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        ),
      );

      final info = await DriverProfileRemoteDataSourceImpl(client: client)
          .getPersonalInfo(accessToken: 't');

      expect(info.driverType, DriverType.commission);
    });

    test('should parse emailVerified when present', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({
            'data': {
              'id': 'id-1',
              'driverCode': 'DRV-1',
              'fullName': 'Test',
              'email': 'test@example.com',
              'emailVerified': true,
              'phone': '+910000000000',
              'status': 'ACTIVE',
              'createdAt': '2026-10-01T08:00:00.000Z',
              'updatedAt': '2026-10-01T08:00:00.000Z',
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        ),
      );

      final info = await DriverProfileRemoteDataSourceImpl(client: client)
          .getPersonalInfo(accessToken: 't');

      expect(info.emailVerified, isTrue);
    });

    test('should allow null email', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({
            'data': {
              'id': 'id-1',
              'driverCode': 'DRV-1',
              'fullName': 'Test',
              'email': null,
              'phone': '+910000000000',
              'status': 'PENDING_REVIEW',
              'createdAt': '2026-10-01T08:00:00.000Z',
              'updatedAt': '2026-10-01T08:00:00.000Z',
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        ),
      );

      final info = await DriverProfileRemoteDataSourceImpl(client: client)
          .getPersonalInfo(accessToken: 't');

      expect(info.email, isNull);
      expect(info.status, DriverAccountStatus.pendingReview);
    });
  });

  group('DriverProfileRemoteDataSourceImpl getBankDetails', () {
    test('should parse masked payout bank details', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'success': true,
            'message': 'OK',
            'data': {
              'accountHolderName': 'Ravi Kumar',
              'accountNumberMasked': 'XXXXXXXX9012',
              'ifscCode': 'SBIN0001234',
              'passbookImageUrl': 'https://signed-download-url.example/...',
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      final bank = await DriverProfileRemoteDataSourceImpl(client: client)
          .getBankDetails(accessToken: 'token-1');

      expect(bank.accountHolderName, 'Ravi Kumar');
      expect(bank.accountNumberMasked, 'XXXXXXXX9012');
      expect(bank.ifscCode, 'SBIN0001234');
      expect(
        bank.passbookImageUrl,
        'https://signed-download-url.example/...',
      );
      expect(captured!.url.path, endsWith('/driver/me/bank'));
      expect(captured!.headers['Authorization'], 'Bearer token-1');
    });
  });

  group('DriverProfileRemoteDataSourceImpl updateBankDetails', () {
    test('should PUT account fields with bearer token', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'success': true,
            'message': 'OK',
            'data': {
              'accountHolderName': 'Ravi Kumar',
              'accountNumberMasked': 'XXXXXXXX9012',
              'ifscCode': 'SBIN0001234',
              'passbookImageUrl': null,
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      final bank = await DriverProfileRemoteDataSourceImpl(client: client)
          .updateBankDetails(
        accessToken: 'token-1',
        accountHolderName: 'Ravi Kumar',
        accountNumber: '123456789012',
        ifscCode: 'SBIN0001234',
      );

      expect(bank.accountHolderName, 'Ravi Kumar');
      expect(bank.ifscCode, 'SBIN0001234');
      expect(captured!.method, 'PUT');
      expect(captured!.url.path, endsWith('/driver/me/bank'));
      expect(captured!.headers['Authorization'], 'Bearer token-1');
      final body = jsonDecode(captured!.body) as Map<String, dynamic>;
      expect(body['accountHolderName'], 'Ravi Kumar');
      expect(body['accountNumber'], '123456789012');
      expect(body['ifscCode'], 'SBIN0001234');
    });

    test('should throw ConflictException on 409', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({'message': 'Account already linked'}),
          409,
          headers: {'content-type': 'application/json'},
        ),
      );

      expect(
        () => DriverProfileRemoteDataSourceImpl(client: client)
            .updateBankDetails(
          accessToken: 'token-1',
          accountHolderName: 'Ravi Kumar',
          accountNumber: '123456789012',
          ifscCode: 'SBIN0001234',
        ),
        throwsA(isA<ConflictException>()),
      );
    });
  });

  group('DriverProfileRemoteDataSourceImpl getVehicleProfile', () {
    test('should parse location and vehicle including null fields', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'data': {
              'location': {
                'zone': 'Ernakulam',
                'regionId': '11111111-1111-4111-8111-111111111111',
                'regionIds': [
                  '11111111-1111-4111-8111-111111111111',
                  '22222222-2222-4222-8222-222222222222',
                ],
                'pincode': '682030',
                'locality': 'Kakkanad',
              },
              'vehicle': {
                'vehicleType': 'CAR',
                'vehicleNumber': 'KL-07-AB-1234',
                'vehicleModel': 'Toyota Innova Crysta',
              },
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      final profile = await DriverProfileRemoteDataSourceImpl(client: client)
          .getVehicleProfile(accessToken: 'token-1');

      expect(profile.location.zone, 'Ernakulam');
      expect(
        profile.location.regionId,
        '11111111-1111-4111-8111-111111111111',
      );
      expect(profile.location.regionIds, [
        '11111111-1111-4111-8111-111111111111',
        '22222222-2222-4222-8222-222222222222',
      ]);
      expect(profile.vehicle.vehicleType, VehicleType.car);
      expect(profile.vehicle.vehicleNumber, 'KL-07-AB-1234');
      expect(captured!.url.path, endsWith('/driver/me/vehicle'));
    });

    test('should tolerate null nested location and vehicle fields', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({
            'data': {
              'location': {
                'zone': null,
                'regionId': null,
                'pincode': null,
                'locality': null,
              },
              'vehicle': {
                'vehicleType': null,
                'vehicleNumber': null,
                'vehicleModel': null,
              },
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        ),
      );

      final profile = await DriverProfileRemoteDataSourceImpl(client: client)
          .getVehicleProfile(accessToken: 't');

      expect(profile.location.zone, isNull);
      expect(profile.location.regionId, isNull);
      expect(profile.location.regionIds, isEmpty);
      expect(profile.vehicle.vehicleType, isNull);
    });
  });

  group('DriverProfileRemoteDataSourceImpl updateLocation', () {
    test('should PUT /driver/me/location with zone and regionId', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({'success': true}),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      await DriverProfileRemoteDataSourceImpl(client: client).updateLocation(
        accessToken: 'token-1',
        zone: 'Kochi',
        regionId: '22222222-2222-4222-8222-222222222222',
      );

      expect(captured!.method, 'PUT');
      expect(captured!.url.path, endsWith('/driver/me/location'));
      final body = jsonDecode(captured!.body) as Map<String, dynamic>;
      expect(body['zone'], 'Kochi');
      expect(body['regionId'], '22222222-2222-4222-8222-222222222222');
    });

    test('should PUT regionIds and derive primary regionId', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({'success': true}),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      await DriverProfileRemoteDataSourceImpl(client: client).updateLocation(
        accessToken: 'token-1',
        zone: 'Kochi',
        regionIds: const [
          '22222222-2222-4222-8222-222222222222',
          '11111111-1111-4111-8111-111111111111',
        ],
      );

      final body = jsonDecode(captured!.body) as Map<String, dynamic>;
      expect(body['zone'], 'Kochi');
      expect(body['regionIds'], [
        '22222222-2222-4222-8222-222222222222',
        '11111111-1111-4111-8111-111111111111',
      ]);
      expect(body['regionId'], '22222222-2222-4222-8222-222222222222');
    });

    test('should omit empty regionId from the body', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({'success': true}),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      await DriverProfileRemoteDataSourceImpl(client: client).updateLocation(
        accessToken: 'token-1',
        zone: 'Kochi',
        regionId: '  ',
      );

      final body = jsonDecode(captured!.body) as Map<String, dynamic>;
      expect(body['zone'], 'Kochi');
      expect(body.containsKey('regionId'), isFalse);
      expect(body.containsKey('regionIds'), isFalse);
    });
  });

  group('DriverProfileRemoteDataSourceImpl vehicle capabilities', () {
    test('should GET vehicle-capabilities and parse arrays', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'vehicleTypes': ['CAR', 'TRAVELLER'],
              'fuelTypes': ['ELECTRIC', 'FUEL'],
              'gearTypes': ['MANUAL'],
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      final model = await DriverProfileRemoteDataSourceImpl(client: client)
          .getVehicleCapabilities(accessToken: 'token-1');

      expect(captured!.method, 'GET');
      expect(
        captured!.url.path,
        endsWith('/driver/me/vehicle-capabilities'),
      );
      expect(model.vehicleTypes, ['CAR', 'TRAVELLER']);
      expect(model.fuelTypes, ['ELECTRIC', 'FUEL']);
      expect(model.gearTypes, ['MANUAL']);
      expect(model.toEntity().vehicleTypes, contains(VehicleType.car));
    });

    test('should PATCH vehicle-capabilities with supplied arrays', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'success': true,
            'statusCode': 200,
            'message': 'Vehicle capabilities updated',
            'data': null,
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      await DriverProfileRemoteDataSourceImpl(client: client)
          .updateVehicleCapabilities(
        accessToken: 'token-1',
        vehicleTypes: ['VAN'],
        fuelTypes: ['FUEL'],
        gearTypes: ['MANUAL'],
      );

      expect(captured!.method, 'PATCH');
      expect(
        captured!.url.path,
        endsWith('/driver/me/vehicle-capabilities'),
      );
      final body = jsonDecode(captured!.body) as Map<String, dynamic>;
      expect(body['vehicleTypes'], ['VAN']);
      expect(body['fuelTypes'], ['FUEL']);
      expect(body['gearTypes'], ['MANUAL']);
    });

    test('should map 409 Conflict when driver is not ACTIVE', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({
            'error': {'message': 'Driver is not ACTIVE'},
          }),
          409,
          headers: {'content-type': 'application/json'},
        ),
      );

      expect(
        () => DriverProfileRemoteDataSourceImpl(client: client)
            .updateVehicleCapabilities(
          accessToken: 'token-1',
          fuelTypes: ['FUEL'],
        ),
        throwsA(isA<ConflictException>()),
      );
    });
  });

  group('DriverProfileRemoteDataSourceImpl getDocuments', () {
    test('should parse document list with missing slots', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'data': [
              {
                'documentType': 'PAN',
                'side': 'SINGLE',
                'status': 'APPROVED',
                'originalFileName': 'pan-card.pdf',
                'contentType': 'application/pdf',
                'sizeBytes': 123456,
                'submittedAt': '2026-10-05T10:00:00.000Z',
                'reviewedAt': '2026-10-06T10:00:00.000Z',
                'rejectionReason': null,
                'viewUrl': 'https://signed-download-url.example/...',
                'viewUrlExpiresAt': '2026-10-18T10:15:00.000Z',
              },
              {
                'documentType': 'AADHAAR',
                'side': 'FRONT',
                'status': 'MISSING',
                'originalFileName': null,
                'contentType': null,
                'sizeBytes': null,
                'submittedAt': null,
                'reviewedAt': null,
                'rejectionReason': null,
                'viewUrl': null,
                'viewUrlExpiresAt': null,
              },
            ],
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      final docs = await DriverProfileRemoteDataSourceImpl(client: client)
          .getDocuments(accessToken: 'token-1');

      expect(docs, hasLength(2));
      expect(docs[0].documentType, DriverDocumentType.pan);
      expect(docs[0].side, DriverDocumentSide.single);
      expect(docs[0].status, DocumentChecklistStatus.approved);
      expect(docs[0].viewUrl, isNotNull);
      expect(docs[1].status, DocumentChecklistStatus.missing);
      expect(docs[1].viewUrl, isNull);
      expect(captured!.url.path, endsWith('/driver/me/documents'));
    });

    test('should request document by type path', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'data': [
              {
                'documentType': 'AADHAAR',
                'side': 'FRONT',
                'status': 'APPROVED',
              },
            ],
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      await DriverProfileRemoteDataSourceImpl(client: client)
          .getDocumentsByType(
        accessToken: 'token-1',
        documentType: 'AADHAAR',
      );

      expect(captured!.url.path, endsWith('/driver/me/documents/AADHAAR'));
    });

    test('should throw UnauthorizedException on 401', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({'message': 'Session expired'}),
          401,
          headers: {'content-type': 'application/json'},
        ),
      );

      expect(
        () => DriverProfileRemoteDataSourceImpl(client: client)
            .getDocuments(accessToken: 'bad'),
        throwsA(isA<UnauthorizedException>()),
      );
    });

    test('should throw ValidationException on 422', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({'message': 'Unsupported document type'}),
          422,
          headers: {'content-type': 'application/json'},
        ),
      );

      expect(
        () => DriverProfileRemoteDataSourceImpl(client: client)
            .getDocumentsByType(
          accessToken: 'token-1',
          documentType: 'UNKNOWN',
        ),
        throwsA(isA<ValidationException>()),
      );
    });

    test('should read nested error.message from API envelope', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({
            'success': false,
            'statusCode': 400,
            'error': {
              'code': 'BAD_REQUEST',
              'message': 'Current password is incorrect',
            },
          }),
          400,
          headers: {'content-type': 'application/json'},
        ),
      );

      expect(
        () => DriverProfileRemoteDataSourceImpl(client: client).changePassword(
          accessToken: 'token-1',
          currentPassword: 'wrong',
          newPassword: 'new-pass-1',
        ),
        throwsA(
          isA<ValidationException>().having(
            (e) => e.message,
            'message',
            'Current password is incorrect',
          ),
        ),
      );
    });

    test('should throw NotFoundException on 404', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({'message': 'Driver not found'}),
          404,
          headers: {'content-type': 'application/json'},
        ),
      );

      expect(
        () => DriverProfileRemoteDataSourceImpl(client: client)
            .getPersonalInfo(accessToken: 'token-1'),
        throwsA(isA<NotFoundException>()),
      );
    });

    test('should throw ServerException on 500', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({'message': 'Unexpected error'}),
          500,
          headers: {'content-type': 'application/json'},
        ),
      );

      expect(
        () => DriverProfileRemoteDataSourceImpl(client: client)
            .getVehicleProfile(accessToken: 'token-1'),
        throwsA(isA<ServerException>()),
      );
    });

    test('should throw NetworkException on client connection failure', () async {
      final client = MockClient(
        (_) async => throw const SocketException('Failed host lookup'),
      );

      expect(
        () => DriverProfileRemoteDataSourceImpl(client: client)
            .getPersonalInfo(accessToken: 'token-1'),
        throwsA(isA<NetworkException>()),
      );
    });

    test('should throw ServerException on malformed JSON body', () async {
      final client = MockClient(
        (_) async => http.Response(
          'not-json',
          200,
          headers: {'content-type': 'application/json'},
        ),
      );

      expect(
        () => DriverProfileRemoteDataSourceImpl(client: client)
            .getPersonalInfo(accessToken: 'token-1'),
        throwsA(isA<ServerException>()),
      );
    });

    test('should tolerate missing optional document metadata fields', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({
            'data': [
              {
                'documentType': 'PAN',
                'side': 'SINGLE',
                'status': 'APPROVED',
              },
            ],
          }),
          200,
          headers: {'content-type': 'application/json'},
        ),
      );

      final docs = await DriverProfileRemoteDataSourceImpl(client: client)
          .getDocuments(accessToken: 'token-1');

      expect(docs, hasLength(1));
      expect(docs.single.originalFileName, isNull);
      expect(docs.single.viewUrl, isNull);
      expect(docs.single.sizeBytes, isNull);
    });
  });

  group('DriverProfileRemoteDataSourceImpl document upload', () {
    test('requestDocumentUploadUrl posts side and contentType', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'data': {
              'objectKey':
                  'driver-documents/id-1/AADHAAR/FRONT/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
              'uploadUrl': 'https://s3.example/document-upload',
              'expiresAt': '2026-10-26T12:00:00.000Z',
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      final result = await DriverProfileRemoteDataSourceImpl(client: client)
          .requestDocumentUploadUrl(
        accessToken: 'token-1',
        documentType: 'AADHAAR',
        side: 'FRONT',
        contentType: 'image/jpeg',
      );

      expect(
        result.objectKey,
        'driver-documents/id-1/AADHAAR/FRONT/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
      );
      expect(result.uploadUrl, 'https://s3.example/document-upload');
      expect(captured!.method, 'POST');
      expect(
        captured!.url.path,
        endsWith('/driver/me/documents/AADHAAR/upload-url'),
      );
      expect(captured!.headers['Authorization'], 'Bearer token-1');
      expect(jsonDecode(captured!.body)['contentType'], 'image/jpeg');
      expect(jsonDecode(captured!.body)['side'], 'FRONT');
    });

    test('requestDocumentUploadUrl omits side for single-sided docs', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'data': {
              'objectKey': 'driver-documents/id-1/PAN/SINGLE/uuid',
              'uploadUrl': 'https://s3.example/document-upload',
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      await DriverProfileRemoteDataSourceImpl(client: client)
          .requestDocumentUploadUrl(
        accessToken: 'token-1',
        documentType: 'PAN',
        contentType: 'image/jpeg',
      );

      expect(
        captured!.url.path,
        endsWith('/driver/me/documents/PAN/upload-url'),
      );
      expect(jsonDecode(captured!.body).containsKey('side'), isFalse);
    });

    test('completeDocumentUpload posts object metadata', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'success': true,
            'message':
                'Document submitted successfully. Please wait for admin verification.',
            'data': {
              'documentType': 'AADHAAR',
              'side': 'FRONT',
              'status': 'PENDING_REVIEW',
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      await DriverProfileRemoteDataSourceImpl(client: client)
          .completeDocumentUpload(
        accessToken: 'token-1',
        documentType: 'AADHAAR',
        side: 'FRONT',
        objectKey:
            'driver-documents/id-1/AADHAAR/FRONT/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
        originalFileName: 'aadhaar-front.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 2048,
      );

      expect(captured!.method, 'POST');
      expect(
        captured!.url.path,
        endsWith('/driver/me/documents/AADHAAR/complete'),
      );
      final body = jsonDecode(captured!.body) as Map<String, dynamic>;
      expect(body['objectKey'], contains('AADHAAR/FRONT'));
      expect(body['originalFileName'], 'aadhaar-front.jpg');
      expect(body['contentType'], 'image/jpeg');
      expect(body['sizeBytes'], 2048);
      expect(body['side'], 'FRONT');
    });

    test('requestDocumentUploadUrl throws ConflictException on 409', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({
            'message': 'Only missing or rejected documents can be updated',
          }),
          409,
          headers: {'content-type': 'application/json'},
        ),
      );

      expect(
        () => DriverProfileRemoteDataSourceImpl(client: client)
            .requestDocumentUploadUrl(
          accessToken: 'token-1',
          documentType: 'PAN',
          contentType: 'image/jpeg',
        ),
        throwsA(isA<ConflictException>()),
      );
    });
  });

  group('DriverProfileRemoteDataSourceImpl profile picture', () {
    test('requestProfilePictureUploadUrl posts contentType', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'data': {
              'objectKey': 'driver-profile-images/id-1/upload-1',
              'uploadUrl': 'https://s3.example/upload',
              'expiresAt': '2026-10-26T12:00:00.000Z',
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      final result = await DriverProfileRemoteDataSourceImpl(client: client)
          .requestProfilePictureUploadUrl(
        accessToken: 'token-1',
        contentType: 'image/jpeg',
      );

      expect(result.objectKey, 'driver-profile-images/id-1/upload-1');
      expect(result.uploadUrl, 'https://s3.example/upload');
      expect(captured!.method, 'POST');
      expect(
        captured!.url.path,
        endsWith('/driver/me/profile-picture/upload-url'),
      );
      expect(captured!.headers['Authorization'], 'Bearer token-1');
      expect(jsonDecode(captured!.body)['contentType'], 'image/jpeg');
    });

    test('completeProfilePictureUpload returns profileImageUrl', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'data': {
              'profileImageUrl': 'https://cdn.example/drivers/id-1.jpg',
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      final url = await DriverProfileRemoteDataSourceImpl(client: client)
          .completeProfilePictureUpload(
        accessToken: 'token-1',
        objectKey: 'driver-profile-images/id-1/upload-1',
      );

      expect(url, 'https://cdn.example/drivers/id-1.jpg');
      expect(captured!.method, 'POST');
      expect(
        captured!.url.path,
        endsWith('/driver/me/profile-picture/complete'),
      );
      expect(
        jsonDecode(captured!.body)['objectKey'],
        'driver-profile-images/id-1/upload-1',
      );
    });
  });
}
