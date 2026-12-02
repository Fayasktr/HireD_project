import 'dart:convert';

import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/storage/secure_storage_service.dart';
import 'package:driver_app/core/constants/storage_keys.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/trips/data/datasources/trip_remote_datasource_impl.dart';
import 'package:driver_app/features/trips/data/models/trip_model.dart';
import 'package:driver_app/features/trips/domain/entities/closure_otp_dispatch_result.dart';
import 'package:driver_app/features/trips/domain/entities/closure_progress.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/save_trip_checklist_item_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/usecases/save_trip_checklist_item_usecase.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_evidence_flow_controller.dart';
import 'package:driver_app/features/trips/presentation/view_models/trip_evidence_flow_step.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/ongoing_custom_checklist_section.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';

import 'fakes.dart';
import 'fixtures/backend_driver_trip_payloads.dart';

class _Storage extends SecureStorageService {
  _Storage(this.values);
  final Map<String, String> values;
  @override
  Future<String?> read(String key) async => values[key];
  @override
  Future<void> write(String key, String value) async => values[key] = value;
  @override
  Future<void> delete(String key) async => values.remove(key);
}

const _config = [
  CustomChecklistConfigItem(
    id: 'chk-photo',
    label: 'Package photo',
    type: CustomChecklistItemType.photo,
    required: true,
  ),
  CustomChecklistConfigItem(
    id: 'chk-id',
    label: 'Package ID',
    type: CustomChecklistItemType.text,
    required: true,
  ),
  CustomChecklistConfigItem(
    id: 'chk-liters',
    label: 'Liters filled',
    type: CustomChecklistItemType.number,
    required: false,
  ),
  CustomChecklistConfigItem(
    id: 'chk-done',
    label: 'Confirm tank cap',
    type: CustomChecklistItemType.checkbox,
    required: false,
  ),
];

void main() {
  group('A1 ClosureProgress backend keys', () {
    test('parses expenseCount/evidenceSubmitted/emailStatus/expiry', () {
      final progress = ClosureProgress.fromJson({
        'expenseCount': 3,
        'zeroExpensesConfirmed': false,
        'evidenceSubmitted': true,
        'otpRequired': true,
        'emailStatus': 'ACCEPTED',
        'emailLinkExpiresAt': '2026-11-24T06:00:00.000Z',
        'nextStep': 'ENTER_OTP',
      });
      expect(progress.savedExpenseCount, 3);
      expect(progress.closureEvidenceSubmitted, isTrue);
      expect(progress.emailRequestStatus, ClosureEmailStatus.sent);
      expect(progress.emailLinkExpiresAt, DateTime.utc(2026, 11, 24, 6));
      expect(progress.canResumeAtOtp, isTrue);
      expect(progress.toJson()['expenseCount'], 3);
      expect(progress.toJson()['emailStatus'], 'SENT');
    });

    test('legacy app keys still parse as aliases', () {
      final progress = ClosureProgress.fromJson({
        'savedExpenseCount': 2,
        'closureEvidenceSubmitted': true,
        'emailRequestStatus': 'FAILED',
        'nextStep': 'REQUEST_OTP',
      });
      expect(progress.savedExpenseCount, 2);
      expect(progress.closureEvidenceSubmitted, isTrue);
      expect(progress.emailRequestStatus, ClosureEmailStatus.failed);
    });

    test('every backend email status maps', () {
      const expected = {
        'PENDING': ClosureEmailStatus.queued,
        'QUEUED': ClosureEmailStatus.queued,
        'SENDING': ClosureEmailStatus.queued,
        'UNCERTAIN': ClosureEmailStatus.queued,
        'ACCEPTED': ClosureEmailStatus.sent,
        'SENT': ClosureEmailStatus.sent,
        'DELIVERED': ClosureEmailStatus.sent,
        'FAILED': ClosureEmailStatus.failed,
        'ERROR': ClosureEmailStatus.failed,
        'EXPIRED': ClosureEmailStatus.expired,
        'UNAVAILABLE': ClosureEmailStatus.unavailable,
        'NOT_REQUIRED': ClosureEmailStatus.notRequired,
        'NOT_REQUESTED': ClosureEmailStatus.notRequested,
      };
      for (final entry in expected.entries) {
        expect(
          ClosureEmailStatus.fromApi(entry.key),
          entry.value,
          reason: entry.key,
        );
      }
      expect(ClosureEmailStatus.fromApi(null), ClosureEmailStatus.notRequested);
      expect(ClosureEmailStatus.fromApi('junk'), ClosureEmailStatus.notRequested);
    });
  });

  group('A3 ClosureOtpDispatchResult backend shape', () {
    test('parses emailStatus/emailLinkExpiresAt and hydrates progress', () {
      final result = ClosureOtpDispatchResult.fromJson({
        'expenseCount': 1,
        'zeroExpensesConfirmed': false,
        'evidenceSubmitted': true,
        'otpRequired': true,
        'emailStatus': 'SENDING',
        'emailLinkExpiresAt': '2026-11-24T06:30:00.000Z',
        'nextStep': 'ENTER_OTP',
      });
      expect(result.status, ClosureEmailStatus.queued);
      expect(result.expiresAt, DateTime.utc(2026, 11, 24, 6, 30));
      expect(result.progress, isNotNull);
      expect(result.progress!.nextStep, ClosureNextStep.enterOtp);
    });

    test('legacy slim keys still parse', () {
      final result = ClosureOtpDispatchResult.fromJson({
        'status': 'SENT',
        'expiresAt': '2026-01-01T00:00:00.000Z',
        'message': 'sent',
      });
      expect(result.status, ClosureEmailStatus.sent);
      expect(result.expiresAt, DateTime.utc(2026, 1, 1));
      expect(result.message, 'sent');
      expect(result.progress, isNull);
    });
  });

  group('OTHER_WORKS saved answers on Trip', () {
    test('TripModel parses customChecklistItems and missing required', () {
      final payload = otherWorksTypedChecklistAssignedPayload();
      payload['status'] = 'ongoing';
      payload['customChecklistItems'] = [
        {
          'id': 'chk-2',
          'label': 'Upload fuel bill photo',
          'type': 'photo',
          'completed': true,
          'photoPath': 'trip-evidence/d/t/uuid',
        },
      ];
      // Config in fixture uses its own ids; verify parse round-trip only.
      final trip = TripModel.fromJson(payload).toEntity();
      expect(trip.customChecklistItems, hasLength(1));
      expect(trip.customChecklistItems.first.photoPath,
          'trip-evidence/d/t/uuid');
    });

    test('missingRequiredChecklistItems uses saved answers by id/label', () {
      final trip = sampleTrip(
        status: TripStatus.ongoing,
        category: TripCategory.otherWorks,
        customChecklistConfig: _config,
        customChecklistItems: const [
          CustomChecklistItemCompletion(
            id: 'chk-photo',
            label: 'Package photo',
            type: CustomChecklistItemType.photo,
            completed: true,
            photoPath: 'trip-evidence/x',
          ),
        ],
      );
      expect(
        trip.missingRequiredChecklistItems.map((e) => e.id),
        ['chk-id'],
      );
    });
  });

  group('PATCH checklist request body', () {
    test('omits type, sends id when present', () {
      final body = SaveTripChecklistItemRequest.fromConfig(
        _config[2],
        completed: true,
        value: 22.5,
      ).toJson();
      expect(body, {'id': 'chk-liters', 'completed': true, 'value': 22.5});
      expect(body.containsKey('type'), isFalse);
    });

    test('legacy id-less step sends label instead of id', () {
      const item = CustomChecklistConfigItem(
        id: '',
        label: 'Old step',
        required: true,
      );
      final body = SaveTripChecklistItemRequest.fromConfig(
        item,
        completed: false,
      ).toJson();
      expect(body, {'label': 'Old step', 'completed': false});
    });

    test('reopen sends completed false without value/photoPath', () {
      final body = SaveTripChecklistItemRequest.fromConfig(
        _config[0],
        completed: false,
      ).toJson();
      expect(body, {'id': 'chk-photo', 'completed': false});
    });
  });

  group('SaveTripChecklistItemUseCase', () {
    test('rejects non-ongoing and non-OTHER_WORKS', () async {
      final repo = FakeTripRepository();
      final useCase = SaveTripChecklistItemUseCase(repo);
      final assigned = await useCase(
        trip: sampleTrip(
          status: TripStatus.assigned,
          category: TripCategory.otherWorks,
        ),
        item: _config[3],
        request: SaveTripChecklistItemRequest.fromConfig(
          _config[3],
          completed: true,
        ),
      );
      expect(assigned.isLeft(), isTrue);

      final delivery = await useCase(
        trip: sampleTrip(
          status: TripStatus.ongoing,
          category: TripCategory.delivery,
        ),
        item: _config[3],
        request: SaveTripChecklistItemRequest.fromConfig(
          _config[3],
          completed: true,
        ),
      );
      expect(delivery.isLeft(), isTrue);
      expect(repo.saveChecklistCallCount, 0);
    });

    test('completed photo/number/text require typed evidence', () async {
      final repo = FakeTripRepository();
      final useCase = SaveTripChecklistItemUseCase(repo);
      final trip = sampleTrip(
        status: TripStatus.ongoing,
        category: TripCategory.otherWorks,
        customChecklistConfig: _config,
      );

      for (final (item, request) in [
        (
          _config[0],
          SaveTripChecklistItemRequest.fromConfig(_config[0], completed: true),
        ),
        (
          _config[2],
          SaveTripChecklistItemRequest.fromConfig(
            _config[2],
            completed: true,
            value: 'not-a-number',
          ),
        ),
        (
          _config[1],
          SaveTripChecklistItemRequest.fromConfig(
            _config[1],
            completed: true,
            value: '  ',
          ),
        ),
      ]) {
        final result = await useCase(trip: trip, item: item, request: request);
        expect(result.isLeft(), isTrue, reason: item.label);
      }
      expect(repo.saveChecklistCallCount, 0);
    });

    test('valid save delegates and returns full list', () async {
      final repo = FakeTripRepository()
        ..saveChecklistResult = const Right([
          CustomChecklistItemCompletion(
            id: 'chk-done',
            label: 'Confirm tank cap',
            completed: true,
          ),
        ]);
      final useCase = SaveTripChecklistItemUseCase(repo);
      final result = await useCase(
        trip: sampleTrip(
          status: TripStatus.ongoing,
          category: TripCategory.otherWorks,
          customChecklistConfig: _config,
        ),
        item: _config[3],
        request: SaveTripChecklistItemRequest.fromConfig(
          _config[3],
          completed: true,
        ),
      );
      expect(result.isRight(), isTrue);
      expect(repo.saveChecklistCallCount, 1);
    });
  });

  group('Flow controller checklist + retreat', () {
    test('seeds saved answers and retreats within wizard steps', () {
      final trip = sampleTrip(
        status: TripStatus.assigned,
        category: TripCategory.otherWorks,
        otpRequired: false,
        customChecklistConfig: _config,
        customChecklistItems: const [
          CustomChecklistItemCompletion(
            id: 'chk-done',
            label: 'Confirm tank cap',
            completed: true,
          ),
          CustomChecklistItemCompletion(
            id: 'chk-liters',
            label: 'Liters filled',
            type: CustomChecklistItemType.number,
            completed: true,
            value: 10,
          ),
        ],
      );
      final controller = TripEvidenceFlowController(trip: trip);
      expect(controller.checklistCompletions['chk-done'], isTrue);
      expect(controller.checklistNumberInputs['chk-liters'], '10');
      final answered = controller.customChecklistItems!;
      expect(answered.map((e) => e.id), containsAll(['chk-done', 'chk-liters']));

      controller.goTo(TripEvidenceFlowStep.startOdometer);
      expect(
        controller.retreatWithin(const [
          TripEvidenceFlowStep.startSelfie,
          TripEvidenceFlowStep.preTripPhotos,
          TripEvidenceFlowStep.startOdometer,
        ]),
        isTrue,
      );
      expect(controller.step, TripEvidenceFlowStep.preTripPhotos);
      controller.dispose();
    });

    test('evidence draft snapshot restores photos and readings', () {
      final trip = sampleTrip(status: TripStatus.assigned);
      final first = TripEvidenceFlowController(trip: trip);
      first.frontPath = '/front.jpg';
      first.startOdometerReading = 42;
      final draft = TripEvidenceDraft.fromFlow(first);

      final second = TripEvidenceFlowController(trip: trip);
      draft.applyTo(second);
      expect(second.frontPath, '/front.jpg');
      expect(second.startOdometerReading, 42);
      first.dispose();
      second.dispose();
    });
  });

  group('Remote PATCH checklist', () {
    setUpAll(() {
      dotenv.loadFromString(
        envString: 'API_BASE_URL=https://api.example.test/api/v1',
      );
    });

    test('PATCHes one item without type and parses full list', () async {
      String? method;
      String? path;
      Map<String, dynamic>? body;
      final client = MockClient((request) async {
        method = request.method;
        path = request.url.path;
        body = jsonDecode(request.body) as Map<String, dynamic>;
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'customChecklistItems': [
                {
                  'id': 'chk-liters',
                  'label': 'Liters filled',
                  'type': 'number',
                  'completed': true,
                  'value': 22.5,
                },
              ],
            },
          }),
          200,
        );
      });
      final ds = TripRemoteDataSourceImpl(
        tokens: TokenManager(
          _Storage({StorageKeys.accessToken: 'token-1'}),
        ),
        client: client,
      );
      final saved = await ds.saveChecklistItem(
        tripId: 't-1',
        request: const SaveTripChecklistItemRequest(
          id: 'chk-liters',
          completed: true,
          value: 22.5,
        ),
      );
      expect(method, 'PATCH');
      expect(path, endsWith('/driver/trips/t-1/checklist'));
      expect(body, {'id': 'chk-liters', 'completed': true, 'value': 22.5});
      expect(saved.single.value, 22.5);
      expect(saved.single.type, CustomChecklistItemType.number);
    });

    test('400 with missingChecklistItems preserves error.details', () async {
      final client = MockClient((request) async {
        return http.Response(
          jsonEncode({
            'success': false,
            'error': {
              'code': 'BAD_REQUEST',
              'message':
                  'Complete the required checklist items before closing the trip',
              'details': {
                'missingChecklistItems': [
                  {
                    'id': 'chk-photo',
                    'label': 'Package photo',
                    'type': 'photo',
                    'required': true,
                  },
                ],
              },
            },
          }),
          400,
        );
      });
      final ds = TripRemoteDataSourceImpl(
        tokens: TokenManager(
          _Storage({StorageKeys.accessToken: 'token-1'}),
        ),
        client: client,
      );

      Object? error;
      try {
        await ds.saveChecklistItem(
          tripId: 't-1',
          request: const SaveTripChecklistItemRequest(
            id: 'chk-photo',
            completed: true,
            photoPath: 'trip-evidence/x',
          ),
        );
      } catch (e) {
        error = e;
      }
      expect(error, isA<ServerException>());
      final details = (error! as ServerException).details;
      expect(details, isNotNull);
      expect(details!['missingChecklistItems'], hasLength(1));
    });
  });

  group('Ongoing checklist widget', () {
    testWidgets('renders saved progress and saves text step on tap',
        (tester) async {
      tester.view.physicalSize = const Size(400, 900);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      SaveTripChecklistItemRequest? captured;
      final trip = sampleTrip(
        status: TripStatus.ongoing,
        category: TripCategory.otherWorks,
        workType: 'Refuel',
        customChecklistConfig: _config,
        customChecklistItems: const [
          CustomChecklistItemCompletion(
            id: 'chk-done',
            label: 'Confirm tank cap',
            completed: true,
          ),
        ],
      );

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: Scaffold(
            body: SingleChildScrollView(
              child: OngoingCustomChecklistSection(
                trip: trip,
                capturePhoto: (_) async => null,
                onSave: (item, request) async {
                  captured = request;
                  return Right([
                    CustomChecklistItemCompletion(
                      id: item.id,
                      label: item.label,
                      type: item.type,
                      completed: request.completed,
                      value: request.value,
                    ),
                  ]);
                },
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('1 of 4 steps completed'), findsOneWidget);
      expect(find.text('Package photo *'), findsWidgets);

      final textField = find.byType(TextField).first;
      await tester.ensureVisible(textField);
      await tester.enterText(textField, 'PKG-42');
      await tester.pump();
      // First Mark complete belongs to the text step (photo has no button).
      await tester.tap(find.text('Mark complete').first);
      await tester.pumpAndSettle();

      expect(captured, isNotNull);
      expect(captured!.completed, isTrue);
      expect(captured!.value, 'PKG-42');
      expect(captured!.toJson().containsKey('type'), isFalse);
    });
  });
}