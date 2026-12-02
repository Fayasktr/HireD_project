import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/constants/storage_keys.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/storage/secure_storage_service.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/features/trips/data/datasources/trip_remote_datasource_impl.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/start_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_type.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import '../../fixtures/backend_driver_trip_payloads.dart';

class _InMemorySecureStorage extends SecureStorageService {
  _InMemorySecureStorage(this._values);

  final Map<String, String> _values;

  @override
  Future<String?> read(String key) async => _values[key];

  @override
  Future<void> write(String key, String value) async {
    _values[key] = value;
  }

  @override
  Future<void> delete(String key) async {
    _values.remove(key);
  }
}

void main() {
  late Directory tempDir;
  late File odoFile;
  late File billFile;

  setUpAll(() {
    dotenv.loadFromString(
      envString: 'API_BASE_URL=https://api.example.test/api/v1',
    );
  });

  setUp(() async {
    tempDir = await Directory.systemTemp.createTemp('trips_ds_test_');
    odoFile = File('${tempDir.path}/odo.jpg')..writeAsBytesSync([1, 2, 3, 4]);
    billFile = File('${tempDir.path}/bill.jpg')..writeAsBytesSync([5, 6, 7, 8]);
  });

  tearDown(() async {
    if (await tempDir.exists()) {
      await tempDir.delete(recursive: true);
    }
  });

  TokenManager makeTokens() {
    return TokenManager(
      _InMemorySecureStorage({StorageKeys.accessToken: 'driver-token-123'}),
    );
  }

  test('requestEvidenceUploadUrl sends CUSTOM_STEP and returns uploadUrl + key',
      () async {
    Map<String, dynamic>? capturedBody;
    String? capturedPath;

    final client = MockClient((request) async {
      capturedPath = request.url.path;
      capturedBody = jsonDecode(request.body) as Map<String, dynamic>;
      return http.Response(
        jsonEncode({
          'success': true,
          'data': {
            'objectKey': 'trip-evidence/drv-1/t-1/uuid-custom',
            'uploadUrl': 'https://s3.example.test/put-custom',
            'expiresAt': '2026-12-01T12:00:00.000Z',
          },
        }),
        200,
      );
    });

    final ds = TripRemoteDataSourceImpl(tokens: makeTokens(), client: client);
    final res = await ds.requestEvidenceUploadUrl(
      tripId: 't-1',
      evidenceType: TripEvidenceType.customStep,
      contentType: 'image/jpeg',
    );

    expect(capturedPath, endsWith('/driver/trips/t-1/evidence/upload-url'));
    expect(capturedBody, {
      'evidenceType': 'CUSTOM_STEP',
      'contentType': 'image/jpeg',
    });
    expect(res.objectKey, 'trip-evidence/drv-1/t-1/uuid-custom');
    expect(res.uploadUrl, 'https://s3.example.test/put-custom');
  });

  test('fetchDriverTrips parses typed OTHER_WORKS checklist and workType',
      () async {
    final client = MockClient((request) async {
      return http.Response(
        jsonEncode({
          'success': true,
          'data': backendDriverTripsListPayload([
            otherWorksTypedChecklistAssignedPayload(),
          ]),
        }),
        200,
        headers: const {'content-type': 'application/json; charset=utf-8'},
      );
    });

    final ds = TripRemoteDataSourceImpl(tokens: makeTokens(), client: client);
    final trips = await ds.fetchDriverTrips();

    expect(trips, hasLength(1));
    final trip = trips.first;
    expect(trip.category, TripCategory.otherWorks);
    expect(trip.workType, 'Refuel');
    expect(trip.otpRequired, isFalse);
    expect(trip.customChecklistConfig, hasLength(4));
    expect(trip.customChecklistConfig![1].type, CustomChecklistItemType.photo);
    expect(trip.customChecklistConfig![2].type, CustomChecklistItemType.number);
    expect(trip.customChecklistConfig![3].type, CustomChecklistItemType.text);
  });

  test(
      'startTrip uploads CUSTOM_STEP photo, preserves pre-uploaded key, skips optional empty, and sends customChecklistItems',
      () async {
    final uploadRequests = <Map<String, dynamic>>[];
    final putUrls = <String>[];
    Map<String, dynamic>? startBody;

    final client = MockClient((request) async {
      final path = request.url.path;
      if (request.method == 'POST' && path.endsWith('/evidence/upload-url')) {
        final decoded = jsonDecode(request.body) as Map<String, dynamic>;
        uploadRequests.add(decoded);
        final evType = decoded['evidenceType'] as String;
        final suffix = evType == 'CUSTOM_STEP' ? 'custom-1' : 'odo-1';
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'objectKey': 'trip-evidence/drv-1/trip-ow-typed-1/$suffix',
              'uploadUrl': 'https://s3.example.test/upload/$suffix',
              'expiresAt': '2026-12-01T12:00:00.000Z',
            },
          }),
          200,
        );
      }

      if (request.method == 'PUT' && request.url.host == 's3.example.test') {
        putUrls.add(request.url.toString());
        return http.Response('', 200);
      }

      if (request.method == 'POST' && path.endsWith('/start')) {
        startBody = jsonDecode(request.body) as Map<String, dynamic>;
        return http.Response(
          jsonEncode({
            'success': true,
            'data': otherWorksTypedChecklistAssignedPayload()
              ..['status'] = 'ongoing',
          }),
          200,
          headers: const {'content-type': 'application/json; charset=utf-8'},
        );
      }

      return http.Response('Not found', 404);
    });

    final ds = TripRemoteDataSourceImpl(tokens: makeTokens(), client: client);
    final started = await ds.startTrip(
      tripId: 'trip-ow-typed-1',
      request: StartTripRequest(
        selfiePath: 'trip-start-selfies/drv-1/trip-ow-typed-1/selfie-uuid',
        startOdometerReading: 55200.5,
        startOdometerPhotoPath: odoFile.path,
        customChecklistItems: [
          const CustomChecklistItemCompletion(
            id: 'chk-1',
            label: 'Confirm tank cap',
            type: CustomChecklistItemType.checkbox,
            completed: true,
          ),
          CustomChecklistItemCompletion(
            id: 'chk-2',
            label: 'Upload fuel bill photo',
            type: CustomChecklistItemType.photo,
            completed: true,
            photoPath: billFile.path,
          ),
          const CustomChecklistItemCompletion(
            id: 'chk-2b',
            label: 'Pre-uploaded photo',
            type: CustomChecklistItemType.photo,
            completed: true,
            photoPath: 'trip-evidence/drv-1/trip-ow-typed-1/already-uploaded',
          ),
          const CustomChecklistItemCompletion(
            id: 'chk-3',
            label: 'Liters filled',
            type: CustomChecklistItemType.number,
            completed: true,
            value: 25.5,
          ),
          const CustomChecklistItemCompletion(
            id: 'chk-4',
            label: 'Attendant name',
            type: CustomChecklistItemType.text,
            completed: true,
            value: 'Raju',
          ),
          const CustomChecklistItemCompletion(
            id: 'chk-5',
            label: 'Optional photo',
            type: CustomChecklistItemType.photo,
            completed: false,
          ),
        ],
      ),
    );

    expect(started.isOngoing, isTrue);
    expect(uploadRequests, [
      {'evidenceType': 'START_ODOMETER', 'contentType': 'image/jpeg'},
      {'evidenceType': 'CUSTOM_STEP', 'contentType': 'image/jpeg'},
    ]);
    expect(putUrls, [
      'https://s3.example.test/upload/odo-1',
      'https://s3.example.test/upload/custom-1',
    ]);
    expect(startBody, isNotNull);
    expect(
      startBody!['startOdometerPhotoPath'],
      'trip-evidence/drv-1/trip-ow-typed-1/odo-1',
    );
    expect(startBody!['customChecklistItems'], [
      {
        'id': 'chk-1',
        'label': 'Confirm tank cap',
        'type': 'checkbox',
        'completed': true,
      },
      {
        'id': 'chk-2',
        'label': 'Upload fuel bill photo',
        'type': 'photo',
        'completed': true,
        'photoPath': 'trip-evidence/drv-1/trip-ow-typed-1/custom-1',
      },
      {
        'id': 'chk-2b',
        'label': 'Pre-uploaded photo',
        'type': 'photo',
        'completed': true,
        'photoPath': 'trip-evidence/drv-1/trip-ow-typed-1/already-uploaded',
      },
      {
        'id': 'chk-3',
        'label': 'Liters filled',
        'type': 'number',
        'completed': true,
        'value': 25.5,
      },
      {
        'id': 'chk-4',
        'label': 'Attendant name',
        'type': 'text',
        'completed': true,
        'value': 'Raju',
      },
      {
        'id': 'chk-5',
        'label': 'Optional photo',
        'type': 'photo',
        'completed': false,
      },
    ]);
  });

  test('startTrip aborts without calling /start when CUSTOM_STEP upload fails',
      () async {
    var startCalled = false;

    final client = MockClient((request) async {
      final path = request.url.path;
      if (request.method == 'POST' && path.endsWith('/evidence/upload-url')) {
        final decoded = jsonDecode(request.body) as Map<String, dynamic>;
        final evType = decoded['evidenceType'] as String;
        if (evType == 'CUSTOM_STEP') {
          return http.Response(
            jsonEncode({'message': 'Upload URL forbidden'}),
            400,
          );
        }
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'objectKey': 'trip-evidence/drv-1/t-1/odo-1',
              'uploadUrl': 'https://s3.example.test/upload/odo-1',
            },
          }),
          200,
        );
      }
      if (request.method == 'PUT') {
        return http.Response('', 200);
      }
      if (request.method == 'POST' && path.endsWith('/start')) {
        startCalled = true;
        return http.Response('{}', 200);
      }
      return http.Response('Not found', 404);
    });

    final ds = TripRemoteDataSourceImpl(tokens: makeTokens(), client: client);
    await expectLater(
      ds.startTrip(
        tripId: 't-1',
        request: StartTripRequest(
          selfiePath: 'trip-start-selfies/drv-1/t-1/selfie-uuid',
          startOdometerReading: 100,
          startOdometerPhotoPath: odoFile.path,
          customChecklistItems: [
            CustomChecklistItemCompletion(
              id: 'chk-2',
              label: 'Upload fuel bill photo',
              type: CustomChecklistItemType.photo,
              completed: true,
              photoPath: billFile.path,
            ),
          ],
        ),
      ),
      throwsA(isA<ServerException>()),
    );
    expect(startCalled, isFalse);
  });
}
