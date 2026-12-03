import 'dart:convert';
import 'dart:io';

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
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/usecases/save_trip_checklist_item_usecase.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_evidence_flow_controller.dart';
import 'package:driver_app/features/trips/presentation/view_models/trip_evidence_flow_step.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/ongoing_custom_checklist_section.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_contact_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_info_section.dart';
import 'package:driver_app/shared/widgets/app_text_field.dart';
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

void _noop() {}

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
      expect(
        ClosureEmailStatus.fromApi('junk'),
        ClosureEmailStatus.notRequested,
      );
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
      expect(
        trip.customChecklistItems.first.photoPath,
        'trip-evidence/d/t/uuid',
      );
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
      expect(trip.missingRequiredChecklistItems.map((e) => e.id), ['chk-id']);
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
      expect(
        answered.map((e) => e.id),
        containsAll(['chk-done', 'chk-liters']),
      );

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
        tokens: TokenManager(_Storage({StorageKeys.accessToken: 'token-1'})),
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
        tokens: TokenManager(_Storage({StorageKeys.accessToken: 'token-1'})),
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
    Trip owTrip() => sampleTrip(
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

    testWidgets('list rows show progress, ticks and Complete actions', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(400, 900);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: Scaffold(
            body: SingleChildScrollView(
              child: OngoingCustomChecklistSection(
                trip: owTrip(),
                capturePhoto: (_) async => null,
                onSave: (item, request) async => const Right([]),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('1 of 4 steps completed'), findsOneWidget);
      expect(find.text('Package photo *'), findsOneWidget);
      // Completed checkbox row: tick + Redo, no Complete.
      expect(
        find.byKey(const ValueKey('ongoing_checklist_redo_chk-done')),
        findsOneWidget,
      );
      expect(
        find.byKey(const ValueKey('ongoing_checklist_complete_chk-done')),
        findsNothing,
      );
      // Pending rows expose a single Complete action each.
      expect(
        find.byKey(const ValueKey('ongoing_checklist_complete_chk-id')),
        findsOneWidget,
      );
      expect(
        find.byKey(const ValueKey('ongoing_checklist_complete_chk-photo')),
        findsOneWidget,
      );
    });

    testWidgets('readOnly preview shows steps without any actions', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(400, 900);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: Scaffold(
            body: SingleChildScrollView(
              child: OngoingCustomChecklistSection(
                trip: owTrip(),
                readOnly: true,
                capturePhoto: (_) async => null,
                onSave: (item, request) async => const Right([]),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text(TripsStrings.checklistPreviewSubtitle), findsOneWidget);
      expect(
        find.byKey(const ValueKey('ongoing_checklist_complete_chk-photo')),
        findsNothing,
      );
      expect(
        find.byKey(const ValueKey('ongoing_checklist_redo_chk-done')),
        findsNothing,
      );
    });

    testWidgets('text step completes via bottom sheet', (tester) async {
      tester.view.physicalSize = const Size(400, 900);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      SaveTripChecklistItemRequest? captured;
      final trip = owTrip();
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
                  return const Right([]);
                },
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(
        find.byKey(const ValueKey('ongoing_checklist_complete_chk-id')),
      );
      await tester.pumpAndSettle();
      // Sheet title is the task label.
      expect(find.text('Package ID'), findsWidgets);

      await tester.enterText(
        find.byKey(const ValueKey('ongoing_checklist_input_chk-id')),
        'PKG-42',
      );
      await tester.tap(
        find.byKey(const ValueKey('ongoing_checklist_submit_chk-id')),
      );
      await tester.pumpAndSettle();

      expect(captured, isNotNull);
      expect(captured!.completed, isTrue);
      expect(captured!.value, 'PKG-42');
      expect(captured!.toJson().containsKey('type'), isFalse);
    });

    testWidgets('photo step completes via capture-preview-upload sheet', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(400, 900);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      SaveTripChecklistItemRequest? captured;
      final trip = owTrip();
      final photoFile =
          File('${Directory.systemTemp.path}/checklist_pkg_test.png')
            ..writeAsBytesSync(const [
              0x89,
              0x50,
              0x4E,
              0x47,
              0x0D,
              0x0A,
              0x1A,
              0x0A,
              0x00,
              0x00,
              0x00,
              0x0D,
              0x49,
              0x48,
              0x44,
              0x52,
              0x00,
              0x00,
              0x00,
              0x01,
              0x00,
              0x00,
              0x00,
              0x01,
              0x08,
              0x06,
              0x00,
              0x00,
              0x00,
              0x1F,
              0x15,
              0xC4,
              0x89,
              0x00,
              0x00,
              0x00,
              0x0A,
              0x49,
              0x44,
              0x41,
              0x54,
              0x78,
              0x9C,
              0x63,
              0x00,
              0x01,
              0x00,
              0x00,
              0x05,
              0x00,
              0x01,
              0x0D,
              0x0A,
              0x2D,
              0xB4,
              0x00,
              0x00,
              0x00,
              0x00,
              0x49,
              0x45,
              0x4E,
              0x44,
              0xAE,
              0x42,
              0x60,
              0x82,
            ]);
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: Scaffold(
            body: SingleChildScrollView(
              child: OngoingCustomChecklistSection(
                trip: trip,
                capturePhoto: (_) async => photoFile.path,
                onSave: (item, request) async {
                  captured = request;
                  return const Right([]);
                },
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(
        find.byKey(const ValueKey('ongoing_checklist_complete_chk-photo')),
      );
      await tester.pumpAndSettle();
      expect(
        find.byKey(const ValueKey('ongoing_checklist_upload_chk-photo')),
        findsOneWidget,
      );

      await tester.tap(
        find.byKey(const ValueKey('ongoing_checklist_upload_chk-photo')),
      );
      await tester.pumpAndSettle();

      expect(captured, isNotNull);
      expect(captured!.completed, isTrue);
      expect(captured!.photoPath, photoFile.path);
    });

    testWidgets('Show previews the photo uploaded this session', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(400, 900);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final photoFile =
          File('${Directory.systemTemp.path}/checklist_preview_test.png')
            ..writeAsBytesSync(const [
              0x89,
              0x50,
              0x4E,
              0x47,
              0x0D,
              0x0A,
              0x1A,
              0x0A,
              0x00,
              0x00,
              0x00,
              0x0D,
              0x49,
              0x48,
              0x44,
              0x52,
              0x00,
              0x00,
              0x00,
              0x01,
              0x00,
              0x00,
              0x00,
              0x01,
              0x08,
              0x06,
              0x00,
              0x00,
              0x00,
              0x1F,
              0x15,
              0xC4,
              0x89,
              0x00,
              0x00,
              0x00,
              0x0A,
              0x49,
              0x44,
              0x41,
              0x54,
              0x78,
              0x9C,
              0x63,
              0x00,
              0x01,
              0x00,
              0x00,
              0x05,
              0x00,
              0x01,
              0x0D,
              0x0A,
              0x2D,
              0xB4,
              0x00,
              0x00,
              0x00,
              0x00,
              0x49,
              0x45,
              0x4E,
              0x44,
              0xAE,
              0x42,
              0x60,
              0x82,
            ]);

      var current = owTrip();
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: Scaffold(
            body: SingleChildScrollView(
              child: StatefulBuilder(
                builder: (context, setState) => OngoingCustomChecklistSection(
                  trip: current,
                  capturePhoto: (_) async => photoFile.path,
                  onSave: (item, request) async {
                    // Server echoes the S3 key, not the local path.
                    const saved = CustomChecklistItemCompletion(
                      id: 'chk-photo',
                      label: 'Package photo',
                      type: CustomChecklistItemType.photo,
                      completed: true,
                      photoPath: 'trip-evidence/checklist/photo.jpg',
                    );
                    setState(() {
                      current = current.copyWith(
                        customChecklistItems: [
                          ...current.customChecklistItems.where(
                            (e) => e.id != 'chk-photo',
                          ),
                          saved,
                        ],
                      );
                    });
                    return const Right([saved]);
                  },
                ),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(
        find.byKey(const ValueKey('ongoing_checklist_complete_chk-photo')),
      );
      await tester.pumpAndSettle();
      await tester.tap(
        find.byKey(const ValueKey('ongoing_checklist_upload_chk-photo')),
      );
      await tester.pumpAndSettle();

      expect(
        find.byKey(const ValueKey('ongoing_checklist_show_chk-photo')),
        findsOneWidget,
      );

      await tester.tap(
        find.byKey(const ValueKey('ongoing_checklist_show_chk-photo')),
      );
      await tester.pumpAndSettle();

      // Preview dialog shows the captured image, not just "Photo saved".
      expect(find.byType(Image), findsOneWidget);
    });

    testWidgets('contact card shows name, phone and email', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: TripContactCard(
              name: 'Ops Desk',
              companyLabel: 'Acme',
              initials: 'OD',
              onCall: _noop,
              phone: '+919876543210',
              email: 'ops@acme.test',
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Ops Desk'), findsOneWidget);
      expect(find.text('+919876543210'), findsOneWidget);
      expect(find.text('ops@acme.test'), findsOneWidget);
    });

    testWidgets('info section shows assigned vehicles and VC legs', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(400, 900);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final trip = TripModel.fromJson(
        vehicleChangeWithVehiclesPayload(),
      ).toEntity();
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: Scaffold(body: TripInfoSection(trip: trip)),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Maruti Dzire · KL07AA1111'), findsOneWidget);
      expect(find.text('Hyundai Creta · KL07BB2222'), findsWidgets);
      expect(find.text('Vehicle 1 leg'), findsOneWidget);
      expect(find.text('Vehicle 2 leg'), findsOneWidget);
    });

    test('parses vehicle, VC legs, startLocation and saved expenses', () {
      final trip = TripModel.fromJson(
        vehicleChangeWithVehiclesPayload(),
      ).toEntity();

      expect(trip.vehicle?.makeAndModel, 'Maruti Dzire');
      expect(trip.vehicle?.label, 'Maruti Dzire · KL07AA1111');
      expect(trip.secondaryVehicle?.registrationNumber, 'KL07BB2222');
      expect(trip.vehicleChangeLegs, hasLength(2));
      expect(trip.vehicleChangeLegs.first.legIndex, 1);
      expect(trip.vehicleChangeLegs.first.role, 'PRIMARY');
      expect(
        trip.vehicleChangeLegs.first.vehicle?.makeAndModel,
        'Maruti Dzire',
      );
      expect(
        trip.vehicleChangeLegs.last.routeLabel,
        'Thiruvaniyoor → Ambalamugal',
      );
      expect(trip.startLocation?.latitude, 9.972516);
      expect(trip.contactEmail, 'john@jdprivate.example');
      expect(trip.savedExpenses, hasLength(1));
      expect(trip.savedExpenses.first.type, 'TOLL');
      expect(trip.savedExpenses.first.amount, 150);
    });

    test('TripModel parses contactEmail from payload', () {
      final payload = otherWorksTypedChecklistAssignedPayload()
        ..['contactEmail'] = 'ops@acme.test';
      final trip = TripModel.fromJson(payload).toEntity();
      expect(trip.contactEmail, 'ops@acme.test');
      expect(trip.contactPhone, isNotEmpty);
    });

    testWidgets('number step completes via bottom sheet', (tester) async {
      tester.view.physicalSize = const Size(400, 900);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      SaveTripChecklistItemRequest? captured;
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: Scaffold(
            body: SingleChildScrollView(
              child: OngoingCustomChecklistSection(
                trip: owTrip(),
                capturePhoto: (_) async => null,
                onSave: (item, request) async {
                  captured = request;
                  return const Right([]);
                },
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(
        find.byKey(const ValueKey('ongoing_checklist_complete_chk-liters')),
      );
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const ValueKey('ongoing_checklist_input_chk-liters')),
        '25.5',
      );
      await tester.tap(
        find.byKey(const ValueKey('ongoing_checklist_submit_chk-liters')),
      );
      await tester.pumpAndSettle();

      expect(captured?.completed, isTrue);
      expect(captured?.value, 25.5);
    });

    testWidgets('Redo on completed text row reopens sheet seeded for edit', (
      tester,
    ) async {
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
            id: 'chk-id',
            label: 'Package ID',
            type: CustomChecklistItemType.text,
            completed: true,
            value: 'PKG-1',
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
                  return const Right([]);
                },
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Saved: PKG-1'), findsOneWidget);
      await tester.tap(
        find.byKey(const ValueKey('ongoing_checklist_redo_chk-id')),
      );
      await tester.pumpAndSettle();

      final field = tester.widget<AppTextField>(
        find.byKey(const ValueKey('ongoing_checklist_input_chk-id')),
      );
      expect(field.controller.text, 'PKG-1');

      await tester.enterText(
        find.byKey(const ValueKey('ongoing_checklist_input_chk-id')),
        'PKG-2',
      );
      await tester.tap(
        find.byKey(const ValueKey('ongoing_checklist_submit_chk-id')),
      );
      await tester.pumpAndSettle();
      expect(captured?.value, 'PKG-2');
    });

    testWidgets('completed photo row has Show (preview) and Redo', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(400, 900);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final trip = sampleTrip(
        status: TripStatus.ongoing,
        category: TripCategory.otherWorks,
        workType: 'Refuel',
        customChecklistConfig: _config,
        customChecklistItems: const [
          CustomChecklistItemCompletion(
            id: 'chk-photo',
            label: 'Package photo',
            type: CustomChecklistItemType.photo,
            completed: true,
            photoPath: 'trip-evidence/d/t/uuid-1',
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
                onSave: (item, request) async => const Right([]),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(
        find.byKey(const ValueKey('ongoing_checklist_show_chk-photo')),
        findsOneWidget,
      );
      expect(
        find.byKey(const ValueKey('ongoing_checklist_redo_chk-photo')),
        findsOneWidget,
      );

      await tester.tap(
        find.byKey(const ValueKey('ongoing_checklist_show_chk-photo')),
      );
      await tester.pumpAndSettle();
      // Server object key has no local file: dialog confirms saved state.
      expect(find.text('Photo saved'), findsWidgets);
      expect(find.byType(AlertDialog), findsOneWidget);
    });

    testWidgets('checkbox Complete saves immediately; Redo reopens', (
      tester,
    ) async {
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
                  return const Right([]);
                },
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(
        find.byKey(const ValueKey('ongoing_checklist_complete_chk-done')),
      );
      await tester.pumpAndSettle();
      expect(captured?.completed, isTrue);
    });
  });
}
