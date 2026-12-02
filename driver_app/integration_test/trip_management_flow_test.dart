// Trip management end-to-end (feature-level) integration tests.
//
// Runs the REAL start/close wizard screens + TripActionsController + use
// cases on a device/emulator, backed by a stateful fake repository that
// mirrors the current backend rules (backend/src/modules/driver-trips):
//  * closure evidence requires expenses added or zero-expenses confirmed
//  * OTP request requires submitted closure evidence
//  * OTHER_WORKS final close requires all required checklist items saved
//  * OTP required per category policy (DELIVERY/RETURN/VC/B2C always,
//    OTHER_WORKS per trip flag)
//
// No live backend is needed. Camera is stubbed through the screens'
// capture seams, like the widget tests.

import 'dart:io';

import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/closure_otp_dispatch_result.dart';
import 'package:driver_app/features/trips/domain/entities/closure_progress.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/discrepancy_explanation_result.dart';
import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:driver_app/features/trips/domain/entities/save_trip_checklist_item_request.dart';
import 'package:driver_app/features/trips/domain/entities/start_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_upload_url.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:driver_app/features/trips/domain/services/trip_device_location.dart';
import 'package:driver_app/features/trips/domain/usecases/add_trip_expense_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/close_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/confirm_zero_expenses_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/request_closure_otp_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/save_trip_checklist_item_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/start_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/submit_closure_evidence_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/submit_discrepancy_explanation_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/upload_start_selfie_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/verify_close_selfie_usecase.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/pages/evidence/trip_close_evidence_screen.dart';
import 'package:driver_app/features/trips/presentation/pages/evidence/trip_start_evidence_screen.dart';
import 'package:driver_app/shared/widgets/app_text_field.dart';
import 'package:driver_app/shared/widgets/evidence_photo_slot.dart';
import 'package:driver_app/shared/widgets/otp_input_row.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';
import 'package:integration_test/integration_test.dart';
import 'package:material_ui/material_ui.dart';

const _kTinyPng = <int>[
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
];

/// Stateful fake mirroring backend lifecycle rules.
class FakeBackend implements TripRepository {
  final Map<String, Trip> _trips = {};
  final Set<String> _expensesReady = {};
  final Set<String> _evidenceSubmitted = {};
  int startCalls = 0;
  int evidenceCalls = 0;
  int otpCalls = 0;
  int closeCalls = 0;

  void seed(Trip trip) => _trips[trip.id] = trip;
  Trip trip(String id) => _trips[id]!;

  @override
  Future<Either<Failure, List<Trip>>> getDriverTrips() async =>
      Right(_trips.values.toList());

  @override
  Future<Either<Failure, String>> uploadStartSelfie({
    required String tripId,
    required String localPath,
  }) async => Right('trip-start-selfies/fake/$tripId/key');

  @override
  Future<Either<Failure, Trip>> startTrip({
    required String tripId,
    required StartTripRequest request,
  }) async {
    startCalls++;
    final started = _trips[tripId]!.copyWith(
      status: TripStatus.ongoing,
      startedAt: DateTime.now().toUtc(),
      startOdometerReading: request.startOdometerReading,
      customChecklistItems:
          request.customChecklistItems ?? _trips[tripId]!.customChecklistItems,
    );
    _trips[tripId] = started;
    return Right(started);
  }

  @override
  Future<Either<Failure, List<CustomChecklistItemCompletion>>>
  saveChecklistItem({
    required String tripId,
    required SaveTripChecklistItemRequest request,
  }) async {
    final trip = _trips[tripId]!;
    if (trip.status != TripStatus.ongoing) {
      return const Left(ServerFailure('Only an ongoing trip can update'));
    }
    final config = trip.customChecklistConfig ?? const [];
    final item = config.firstWhere(
      (c) => request.id != null ? c.id == request.id : c.label == request.label,
    );
    final saved =
        trip.customChecklistItems
            .where((e) => e.id != item.id)
            .toList(growable: true)
          ..add(
            CustomChecklistItemCompletion(
              id: item.id,
              label: item.label,
              type: item.type,
              completed: request.completed,
              value: request.completed ? request.value : null,
              photoPath: request.completed ? request.photoPath : null,
            ),
          );
    _trips[tripId] = trip.copyWith(customChecklistItems: saved);
    return Right(saved);
  }

  @override
  Future<Either<Failure, TripEvidenceUploadUrl>> requestEvidenceUploadUrl({
    required String tripId,
    required TripEvidenceType evidenceType,
    required String contentType,
  }) async => Right(
    TripEvidenceUploadUrl(
      objectKey: 'trip-evidence/fake/$tripId/${evidenceType.apiValue}',
      uploadUrl: 'https://example.test/upload',
      expiresAt: DateTime.now().add(const Duration(minutes: 5)),
    ),
  );

  @override
  Future<Either<Failure, Unit>> addExpense({
    required String tripId,
    required ExpenseType type,
    required double amount,
    String? description,
    String? receiptPath,
  }) async {
    _expensesReady.add(tripId);
    return const Right(unit);
  }

  @override
  Future<Either<Failure, Unit>> confirmZeroExpenses({
    required String tripId,
  }) async {
    _expensesReady.add(tripId);
    return const Right(unit);
  }

  @override
  Future<Either<Failure, Unit>> verifyCloseSelfie({
    required String tripId,
    required String selfiePath,
  }) async => const Right(unit);

  @override
  Future<Either<Failure, Unit>> submitClosureEvidence({
    required String tripId,
    required CloseTripRequest request,
  }) async {
    evidenceCalls++;
    // Backend: Add trip expenses or confirm there are no expenses first.
    if (!_expensesReady.contains(tripId)) {
      return const Left(
        ServerFailure(
          'Add trip expenses or confirm there are no expenses before '
          'submitting closure evidence',
        ),
      );
    }
    _evidenceSubmitted.add(tripId);
    _trips[tripId] = _trips[tripId]!.copyWith(
      endOdometerReading: request.endOdometerReading,
    );
    return const Right(unit);
  }

  @override
  Future<Either<Failure, ClosureOtpDispatchResult>> requestClosureOtp({
    required String tripId,
  }) async {
    otpCalls++;
    if (!_evidenceSubmitted.contains(tripId)) {
      return const Left(
        ConflictFailure('Submit closure evidence before requesting an OTP'),
      );
    }
    return Right(
      ClosureOtpDispatchResult(
        status: ClosureEmailStatus.sent,
        expiresAt: DateTime.now().add(const Duration(minutes: 10)),
      ),
    );
  }

  @override
  Future<Either<Failure, CloseTripResult>> closeTrip({
    required String tripId,
    required CloseTripRequest request,
  }) async {
    closeCalls++;
    final trip = _trips[tripId]!;
    if (!_evidenceSubmitted.contains(tripId)) {
      return const Left(
        ConflictFailure('Submit closure evidence before closing the trip'),
      );
    }
    // Backend: B2B OTHER_WORKS required checklist enforced at final close.
    if (trip.entityType == TripEntityType.b2b &&
        trip.category == TripCategory.otherWorks) {
      final missing = trip.missingRequiredChecklistItems;
      if (missing.isNotEmpty) {
        return Left(
          ChecklistIncompleteFailure(
            'Complete the required checklist items before closing the trip',
            missingItems: missing,
          ),
        );
      }
    }
    if (request.staged && trip.requiresOtpOnCloseForTest) {
      // OTP presence is validated by CloseTripUseCase before reaching here.
    }
    final closed = trip.copyWith(
      status: TripStatus.closed,
      completedAt: DateTime.now().toUtc(),
      walletCreditAmount: 500,
    );
    _trips[tripId] = closed;
    return Right(CloseTripResult(trip: closed, walletCreditAmount: 500));
  }

  @override
  Future<Either<Failure, DiscrepancyExplanationResult>>
  submitDiscrepancyExplanation({
    required String tripId,
    required String driverExplanation,
  }) async => Right(
    DiscrepancyExplanationResult(
      tripId: tripId,
      driverExplanation: driverExplanation,
      payoutHoldStatus: TripPayoutHoldStatus.held,
    ),
  );
}

extension on Trip {
  bool get requiresOtpOnCloseForTest => otpRequired;
}

class _FakeDeviceLocation implements TripDeviceLocation {
  @override
  Future<TripDeviceLocationResult> currentPosition() async =>
      const TripDeviceLocationResult(
        location: TripLocation(latitude: 10.0067, longitude: 76.3626),
      );
}

Trip makeTrip({
  required String id,
  TripCategory category = TripCategory.delivery,
  TripEntityType entityType = TripEntityType.b2b,
  bool otpRequired = true,
  List<CustomChecklistConfigItem>? checklist,
  String? parentTripId,
  int? legIndex,
}) {
  return Trip(
    id: id,
    code: 'HD-$id',
    driverId: 'driver-1',
    status: TripStatus.assigned,
    scheduledAt: DateTime.now().toUtc(),
    pickup: const TripLocation(latitude: 9.9772, longitude: 76.2756),
    destination: const TripLocation(latitude: 10.0067, longitude: 76.3626),
    entityType: entityType,
    category: category,
    otpRequired: otpRequired,
    customChecklistConfig: checklist,
    workType: category == TripCategory.otherWorks ? 'Refuel' : null,
    parentTripId: parentTripId,
    legIndex: legIndex,
  );
}

TripActionsController makeActions(FakeBackend repo) {
  return TripActionsController(
    startTripUseCase: StartTripUseCase(repo),
    uploadStartSelfieUseCase: UploadStartSelfieUseCase(repo),
    addExpenseUseCase: AddTripExpenseUseCase(repo),
    confirmZeroExpensesUseCase: ConfirmZeroExpensesUseCase(repo),
    verifyCloseSelfieUseCase: VerifyCloseSelfieUseCase(repo),
    submitClosureEvidenceUseCase: SubmitClosureEvidenceUseCase(repo),
    requestClosureOtpUseCase: RequestClosureOtpUseCase(repo),
    saveTripChecklistItemUseCase: SaveTripChecklistItemUseCase(repo),
    closeTripUseCase: CloseTripUseCase(repo),
    submitDiscrepancyExplanationUseCase: SubmitDiscrepancyExplanationUseCase(
      repo,
    ),
  );
}

/// Visual pacing so a human watching the device can follow each step.
Future<void> pace(WidgetTester tester) async {
  await Future.delayed(const Duration(milliseconds: 800));
  await tester.pump();
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  late File photo;
  setUpAll(() async {
    // Real 1x1 PNG (decoder sniffs content); a stub JPEG header is rejected
    // by the device image codec.
    photo = File('${Directory.systemTemp.path}/it_capture.jpg')
      ..writeAsBytesSync(_kTinyPng);
  });

  Future<Trip?> runStart(
    WidgetTester tester, {
    required Trip trip,
    required TripActionsController actions,
    required bool vehiclePhotos,
  }) async {
    Trip? started;
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: Builder(
          builder: (context) => Scaffold(
            body: Center(
              child: TextButton(
                onPressed: () async {
                  started = await Navigator.of(context).push<Trip>(
                    MaterialPageRoute(
                      builder: (_) => TripStartEvidenceScreen(
                        trip: trip,
                        actionsController: actions,
                        captureSelfie: (_) async => photo.path,
                        capturePhoto: (_) async => photo.path,
                        deviceLocation: _FakeDeviceLocation(),
                      ),
                    ),
                  );
                },
                child: const Text('open-start'),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('open-start'));
    await tester.pumpAndSettle();
    await pace(tester);

    await tester.tap(find.text(TripsStrings.selfieConsentProceed).last);
    await tester.pumpAndSettle();
    await pace(tester);

    if (vehiclePhotos) {
      for (var i = 0; i < 4; i++) {
        final slot = find.byType(EvidencePhotoSlot).at(i);
        await tester.ensureVisible(slot);
        await tester.tap(slot);
        await tester.pump();
        await pace(tester);
      }
    }
    // OTHER_WORKS: checklist may stay empty at start.
    await tester.tap(find.text(TripsStrings.continueLabel));
    await tester.pumpAndSettle();
    await pace(tester);

    await tester.enterText(find.byType(AppTextField).first, '1000');
    final odo = find.byType(EvidencePhotoSlot).first;
    await tester.ensureVisible(odo);
    await tester.tap(odo);
    await tester.pump();
    await tester.tap(find.text(TripsStrings.startTrip));
    await tester.pumpAndSettle();
    await pace(tester);
    return started;
  }

  Future<CloseTripResult?> runClose(
    WidgetTester tester, {
    required Trip trip,
    required TripActionsController actions,
    required bool vehiclePhotos,
    required bool otp,
    double endReading = 1042.5,
  }) async {
    CloseTripResult? result;
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: Builder(
          builder: (context) => Scaffold(
            body: Center(
              child: TextButton(
                onPressed: () async {
                  result = await Navigator.of(context).push<CloseTripResult>(
                    MaterialPageRoute(
                      builder: (_) => TripCloseEvidenceScreen(
                        trip: trip,
                        actionsController: actions,
                        captureSelfie: (_) async => photo.path,
                        capturePhoto: (_) async => photo.path,
                        deviceLocation: _FakeDeviceLocation(),
                      ),
                    ),
                  );
                },
                child: const Text('open-close'),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('open-close'));
    await Future.delayed(Duration(seconds: 1));
    await tester.pumpAndSettle();
    await pace(tester);

    await tester.tap(find.text(TripsStrings.selfieConsentProceed).last);
    await Future.delayed(Duration(seconds: 1));
    await tester.pumpAndSettle();
    await pace(tester);

    if (vehiclePhotos) {
      for (var i = 0; i < 4; i++) {
        final slot = find.byType(EvidencePhotoSlot).at(i);
        await tester.ensureVisible(slot);
        await Future.delayed(Duration(seconds: 1));
        await tester.tap(slot);
        await tester.pump();
        await pace(tester);
      }
      await Future.delayed(Duration(seconds: 1));
      await tester.tap(find.text(TripsStrings.continueLabel));
      await tester.pumpAndSettle();
      await pace(tester);
    }

    await tester.enterText(find.byType(AppTextField).first, '$endReading');
    await Future.delayed(Duration(seconds: 1));
    final odo = find.byType(EvidencePhotoSlot).first;
    await Future.delayed(Duration(seconds: 1));
    await tester.ensureVisible(odo);
    await tester.tap(odo);
    await tester.pump();
    await tester.tap(find.text(TripsStrings.continueLabel));
    await tester.pumpAndSettle();
    await pace(tester);

    // Evidence must land on the SAVED screen first.
    expect(find.text(TripsStrings.closureEvidenceSavedTitle), findsWidgets);

    if (otp) {
      await tester.tap(find.text(TripsStrings.verifyOtpToClose));
      // Manual pumps: the OTP screen runs a resend countdown timer.
      for (var i = 0; i < 12; i++) {
        await tester.pump(const Duration(milliseconds: 60));
      }
      expect(find.byType(OtpInputRow), findsOneWidget);
      await Future.delayed(Duration(seconds: 1));
      await tester.enterText(find.byType(OtpInputRow), '123456');
      await tester.pump();
      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();
      await pace(tester);
      await Future.delayed(Duration(seconds: 1));
      await tester.tap(find.text('Verify'));
      await tester.pumpAndSettle();
      await pace(tester);
    } else {
      await tester.tap(find.text(TripsStrings.completeClosure));
      await tester.pumpAndSettle();
      await pace(tester);
    }
    return result;
  }

  Future<void> confirmNoExpenses(
    TripActionsController actions,
    Trip trip,
  ) async {
    final res = await actions.persistExpenses(
      trip: trip,
      expenses: const [],
      hadNoExpenses: true,
    );
    expect(res.isRight(), isTrue);
  }

  testWidgets('DELIVERY B2B: assigned -> ongoing -> closed with OTP', (
    tester,
  ) async {
    final repo = FakeBackend();
    final actions = makeActions(repo);
    final trip = makeTrip(id: 'it-delivery');
    repo.seed(trip);

    final started = await runStart(
      tester,
      trip: trip,
      actions: actions,
      vehiclePhotos: true,
    );
    expect(started?.status, TripStatus.ongoing);
    expect(repo.startCalls, 1);

    await confirmNoExpenses(actions, repo.trip(trip.id));

    final closed = await runClose(
      tester,
      trip: repo.trip(trip.id),
      actions: actions,
      vehiclePhotos: true,
      otp: true,
    );
    expect(closed?.trip.status, TripStatus.closed);
    expect(repo.evidenceCalls, 1);
    expect(repo.otpCalls, 1);
    expect(repo.closeCalls, 1);
  });

  testWidgets(
    'OTHER_WORKS with OTP: checklist done during trip, then OTP close',
    (tester) async {
      const config = [
        CustomChecklistConfigItem(
          id: 'pkg-id',
          label: 'Package ID',
          type: CustomChecklistItemType.text,
          required: true,
        ),
        CustomChecklistConfigItem(
          id: 'cap',
          label: 'Confirm tank cap',
          type: CustomChecklistItemType.checkbox,
          required: true,
        ),
      ];
      final repo = FakeBackend();
      final actions = makeActions(repo);
      final trip = makeTrip(
        id: 'it-ow-otp',
        category: TripCategory.otherWorks,
        checklist: config,
      );
      repo.seed(trip);

      final started = await runStart(
        tester,
        trip: trip,
        actions: actions,
        vehiclePhotos: false,
      );
      expect(started?.status, TripStatus.ongoing);

      // Complete the checklist in any order during the trip.
      final ongoing = repo.trip(trip.id);
      for (final item in config.reversed) {
        final saved = await actions.saveChecklistItem(
          trip: ongoing,
          item: item,
          request: item.type == CustomChecklistItemType.text
              ? SaveTripChecklistItemRequest.fromConfig(
                  item,
                  completed: true,
                  value: 'PKG-9',
                )
              : SaveTripChecklistItemRequest.fromConfig(item, completed: true),
        );
        expect(saved.isRight(), isTrue, reason: item.label);
      }

      await confirmNoExpenses(actions, repo.trip(trip.id));
      final closed = await runClose(
        tester,
        trip: repo.trip(trip.id),
        actions: actions,
        vehiclePhotos: false,
        otp: true,
        endReading: 1010,
      );
      expect(closed?.trip.status, TripStatus.closed);
      expect(repo.closeCalls, 1);
    },
  );

  testWidgets('OTHER_WORKS without OTP closes from the saved screen', (
    tester,
  ) async {
    final repo = FakeBackend();
    final actions = makeActions(repo);
    final trip = makeTrip(
      id: 'it-ow-nootp',
      category: TripCategory.otherWorks,
      otpRequired: false,
      checklist: const [
        CustomChecklistConfigItem(
          id: 'cap',
          label: 'Confirm tank cap',
          type: CustomChecklistItemType.checkbox,
          required: false,
        ),
      ],
    );
    repo.seed(trip);

    await runStart(tester, trip: trip, actions: actions, vehiclePhotos: false);
    await confirmNoExpenses(actions, repo.trip(trip.id));

    final closed = await runClose(
      tester,
      trip: repo.trip(trip.id),
      actions: actions,
      vehiclePhotos: false,
      otp: false,
      endReading: 1010,
    );
    expect(closed?.trip.status, TripStatus.closed);
    expect(repo.otpCalls, 0);
  });

  testWidgets('RETURN: assigned -> ongoing -> closed with OTP', (tester) async {
    final repo = FakeBackend();
    final actions = makeActions(repo);
    final trip = makeTrip(id: 'it-return', category: TripCategory.returnTrip);
    repo.seed(trip);

    await runStart(tester, trip: trip, actions: actions, vehiclePhotos: true);
    await confirmNoExpenses(actions, repo.trip(trip.id));

    final closed = await runClose(
      tester,
      trip: repo.trip(trip.id),
      actions: actions,
      vehiclePhotos: true,
      otp: true,
    );
    expect(closed?.trip.status, TripStatus.closed);
  });

  testWidgets('Vehicle-change leg: single-vehicle evidence, OTP close', (
    tester,
  ) async {
    final repo = FakeBackend();
    final actions = makeActions(repo);
    final trip = makeTrip(
      id: 'it-vc-leg',
      category: TripCategory.vehicleChange,
      parentTripId: 'it-vc-parent',
      legIndex: 1,
    );
    repo.seed(trip);

    await runStart(tester, trip: trip, actions: actions, vehiclePhotos: true);
    await confirmNoExpenses(actions, repo.trip(trip.id));

    final closed = await runClose(
      tester,
      trip: repo.trip(trip.id),
      actions: actions,
      vehiclePhotos: true,
      otp: true,
    );
    expect(closed?.trip.status, TripStatus.closed);
  });

  testWidgets('B2C delivery: assigned -> ongoing -> closed with OTP', (
    tester,
  ) async {
    final repo = FakeBackend();
    final actions = makeActions(repo);
    final trip = makeTrip(id: 'it-b2c', entityType: TripEntityType.b2c);
    repo.seed(trip);

    await runStart(tester, trip: trip, actions: actions, vehiclePhotos: true);
    await confirmNoExpenses(actions, repo.trip(trip.id));

    final closed = await runClose(
      tester,
      trip: repo.trip(trip.id),
      actions: actions,
      vehiclePhotos: true,
      otp: true,
    );
    expect(closed?.trip.status, TripStatus.closed);
    expect(closed?.walletCreditAmount, 500);
  });

  testWidgets('closure evidence is rejected before expenses are confirmed', (
    tester,
  ) async {
    final repo = FakeBackend();
    final actions = makeActions(repo);
    final trip = makeTrip(id: 'it-expense-gate');
    repo.seed(trip);

    await runStart(tester, trip: trip, actions: actions, vehiclePhotos: true);
    // No confirmNoExpenses: backend rule must block evidence submit,
    // and the wizard must stay on the odometer step (not blank/saved).
    await runCloseExpectingExpenseBlock(tester, actions, repo.trip(trip.id));
    expect(repo.trip(trip.id).status, TripStatus.ongoing);
  });
}

Future<void> runCloseExpectingExpenseBlock(
  WidgetTester tester,
  TripActionsController actions,
  Trip trip,
) async {
  await tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.lightTheme,
      home: TripCloseEvidenceScreen(
        trip: trip,
        actionsController: actions,
        captureSelfie: (_) async =>
            '${Directory.systemTemp.path}/it_capture.jpg',
        capturePhoto: (_) async =>
            '${Directory.systemTemp.path}/it_capture.jpg',
        deviceLocation: _FakeDeviceLocation(),
      ),
    ),
  );
  await tester.pumpAndSettle();
  await pace(tester);
  await tester.tap(find.text(TripsStrings.selfieConsentProceed).last);
  await tester.pumpAndSettle();
  await pace(tester);
  for (var i = 0; i < 4; i++) {
    final slot = find.byType(EvidencePhotoSlot).at(i);
    await tester.ensureVisible(slot);
    await tester.tap(slot);
    await tester.pump();
    await pace(tester);
  }
  await tester.tap(find.text(TripsStrings.continueLabel));
  await tester.pumpAndSettle();
  await pace(tester);
  await tester.enterText(find.byType(AppTextField).first, '1042.5');
  final odo = find.byType(EvidencePhotoSlot).first;
  await tester.ensureVisible(odo);
  await tester.tap(odo);
  await tester.pump();
  await tester.tap(find.text(TripsStrings.continueLabel));
  await tester.pumpAndSettle();
  await pace(tester);
  expect(find.text(TripsStrings.endOdometerTitle), findsOneWidget);
  expect(find.text(TripsStrings.closureEvidenceSavedTitle), findsNothing);
}
