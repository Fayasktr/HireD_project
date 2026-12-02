import 'dart:io';

import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/evidence_capture_source.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/services/trip_device_location.dart';
import 'package:driver_app/features/trips/domain/usecases/add_trip_expense_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/close_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/confirm_zero_expenses_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/request_closure_otp_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/start_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/submit_closure_evidence_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/submit_discrepancy_explanation_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/upload_start_selfie_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/verify_close_selfie_usecase.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_evidence_flow_controller.dart';
import 'package:driver_app/features/trips/presentation/pages/evidence/trip_close_evidence_screen.dart';
import 'package:driver_app/features/trips/presentation/pages/evidence/trip_start_evidence_screen.dart';
import 'package:driver_app/features/trips/presentation/view_models/trip_evidence_flow_step.dart';
import 'package:driver_app/shared/widgets/app_text_field.dart';
import 'package:driver_app/shared/widgets/evidence_photo_slot.dart';
import 'package:driver_app/shared/widgets/otp_input_row.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../fakes.dart';

class _FakeDeviceLocation implements TripDeviceLocation {
  @override
  Future<TripDeviceLocationResult> currentPosition() async =>
      const TripDeviceLocationResult(
        location: TripLocation(latitude: 10.0067, longitude: 76.3626),
      );
}

TripActionsController _actionsFor(FakeTripRepository repo) {
  return TripActionsController(
    startTripUseCase: StartTripUseCase(repo),
    uploadStartSelfieUseCase: UploadStartSelfieUseCase(repo),
    addExpenseUseCase: AddTripExpenseUseCase(repo),
    confirmZeroExpensesUseCase: ConfirmZeroExpensesUseCase(repo),
    verifyCloseSelfieUseCase: VerifyCloseSelfieUseCase(repo),
    submitClosureEvidenceUseCase: SubmitClosureEvidenceUseCase(repo),
    requestClosureOtpUseCase: RequestClosureOtpUseCase(repo),
    closeTripUseCase: CloseTripUseCase(repo),
    submitDiscrepancyExplanationUseCase: SubmitDiscrepancyExplanationUseCase(
      repo,
    ),
  );
}

void main() {
  group('Flow plan per trip type', () {
    test('DELIVERY B2B: selfie, vehicle photos, odometers, OTP, completed', () {
      final c = TripEvidenceFlowController(
        trip: sampleTrip(category: TripCategory.delivery),
      );
      expect(c.plan.steps, [
        TripEvidenceFlowStep.startSelfie,
        TripEvidenceFlowStep.preTripPhotos,
        TripEvidenceFlowStep.startOdometer,
        TripEvidenceFlowStep.execution,
        TripEvidenceFlowStep.closeSelfie,
        TripEvidenceFlowStep.closeVehiclePhotos,
        TripEvidenceFlowStep.endOdometer,
        TripEvidenceFlowStep.otp,
        TripEvidenceFlowStep.completed,
      ]);
      c.dispose();
    });

    test('OTHER_WORKS without OTP skips close vehicle photos and OTP', () {
      final c = TripEvidenceFlowController(
        trip: sampleTrip(
          category: TripCategory.otherWorks,
          otpRequired: false,
          workType: 'Refuel',
          customChecklistConfig: const [
            CustomChecklistConfigItem(id: 'a', label: 'A', required: true),
          ],
        ),
      );
      expect(c.plan.steps, isNot(contains(TripEvidenceFlowStep.otp)));
      expect(
        c.plan.steps,
        isNot(contains(TripEvidenceFlowStep.closeVehiclePhotos)),
      );
      expect(c.plan.steps, contains(TripEvidenceFlowStep.preTripPhotos));
      c.dispose();
    });

    test('OTHER_WORKS with OTP keeps OTP step', () {
      final c = TripEvidenceFlowController(
        trip: sampleTrip(
          category: TripCategory.otherWorks,
          otpRequired: true,
          workType: 'Refuel',
          customChecklistConfig: const [
            CustomChecklistConfigItem(id: 'a', label: 'A', required: true),
          ],
        ),
      );
      expect(c.plan.steps, contains(TripEvidenceFlowStep.otp));
      c.dispose();
    });

    test('Vehicle-change leg uses single-vehicle evidence', () {
      final c = TripEvidenceFlowController(
        trip: sampleTrip(
          category: TripCategory.vehicleChange,
          parentTripId: 'parent-1',
          legIndex: 1,
        ),
      );
      expect(c.requirements.requiresSecondaryVehiclePhotos, isFalse);
      expect(c.requirements.requiresHandoverChecklist, isFalse);
      expect(c.plan.steps, contains(TripEvidenceFlowStep.otp));
      c.dispose();
    });

    test('Legacy flat vehicle-change requires secondary photos + handover', () {
      final c = TripEvidenceFlowController(
        trip: sampleTrip(category: TripCategory.vehicleChange),
      );
      expect(c.requirements.requiresSecondaryVehiclePhotos, isTrue);
      expect(c.requirements.requiresHandoverChecklist, isTrue);
      c.dispose();
    });

    test('B2C delivery requires vehicle photos and OTP', () {
      final c = TripEvidenceFlowController(
        trip: sampleTrip(entityType: TripEntityType.b2c),
      );
      expect(c.requirements.requiresVehiclePhotos, isTrue);
      expect(c.requirements.requiresOtpOnClose, isTrue);
      c.dispose();
    });

    test('RETURN requires OTP close', () {
      final c = TripEvidenceFlowController(
        trip: sampleTrip(category: TripCategory.returnTrip),
      );
      expect(c.plan.steps, contains(TripEvidenceFlowStep.otp));
      c.dispose();
    });
  });

  group('Back navigation state (controller)', () {
    test('retreat walks every close step back and stops at the first', () {
      final c = TripEvidenceFlowController(
        trip: sampleTrip(status: TripStatus.ongoing),
      );
      const wizard = [
        TripEvidenceFlowStep.closeSelfie,
        TripEvidenceFlowStep.closeVehiclePhotos,
        TripEvidenceFlowStep.endOdometer,
      ];
      c.goTo(TripEvidenceFlowStep.endOdometer);
      expect(c.retreatWithin(wizard), isTrue);
      expect(c.step, TripEvidenceFlowStep.closeVehiclePhotos);
      expect(c.retreatWithin(wizard), isTrue);
      expect(c.step, TripEvidenceFlowStep.closeSelfie);
      expect(c.retreatWithin(wizard), isFalse);
      expect(c.step, TripEvidenceFlowStep.closeSelfie);
      c.dispose();
    });

    test('back from close vehicle photos is locked once selfie verified', () {
      final c = TripEvidenceFlowController(
        trip: sampleTrip(status: TripStatus.ongoing),
      );
      const wizard = [
        TripEvidenceFlowStep.closeSelfie,
        TripEvidenceFlowStep.closeVehiclePhotos,
        TripEvidenceFlowStep.endOdometer,
      ];
      c.closeSelfieVerified = true;
      c.goTo(TripEvidenceFlowStep.closeVehiclePhotos);
      expect(c.retreatWithin(wizard), isFalse);
      expect(c.step, TripEvidenceFlowStep.closeVehiclePhotos);

      // Vehicle photos can still be revisited from the odometer step.
      c.goTo(TripEvidenceFlowStep.endOdometer);
      expect(c.retreatWithin(wizard), isTrue);
      expect(c.step, TripEvidenceFlowStep.closeVehiclePhotos);
      c.dispose();
    });

    test('back from pre-trip photos is locked once start selfie uploaded', () {
      final c = TripEvidenceFlowController(
        trip: sampleTrip(entityType: TripEntityType.b2c),
      );
      const wizard = [
        TripEvidenceFlowStep.startSelfie,
        TripEvidenceFlowStep.preTripPhotos,
        TripEvidenceFlowStep.startOdometer,
      ];
      c.startSelfieObjectKey = 'trip-start-selfies/selfie.jpg';
      c.goTo(TripEvidenceFlowStep.preTripPhotos);
      expect(c.retreatWithin(wizard), isFalse);
      expect(c.step, TripEvidenceFlowStep.preTripPhotos);
      c.dispose();
    });

    test('back to the start selfie still works before upload', () {
      final c = TripEvidenceFlowController(
        trip: sampleTrip(entityType: TripEntityType.b2c),
      );
      const wizard = [
        TripEvidenceFlowStep.startSelfie,
        TripEvidenceFlowStep.preTripPhotos,
        TripEvidenceFlowStep.startOdometer,
      ];
      c.goTo(TripEvidenceFlowStep.preTripPhotos);
      expect(c.retreatWithin(wizard), isTrue);
      expect(c.step, TripEvidenceFlowStep.startSelfie);
      c.dispose();
    });

    test('state survives step back and forward again', () {
      final c = TripEvidenceFlowController(
        trip: sampleTrip(status: TripStatus.ongoing),
      );
      c.goTo(TripEvidenceFlowStep.closeVehiclePhotos);
      for (final slot in ['front', 'back', 'left', 'right']) {
        c.setEvidencePhoto(
          slot: slot,
          path: '/$slot.jpg',
          source: EvidenceCaptureSource.camera,
        );
      }
      expect(c.advance(), isTrue);
      c.endOdometerReading = 1042.5;
      c.setEvidencePhoto(
        slot: 'endOdometer',
        path: '/odo.jpg',
        source: EvidenceCaptureSource.camera,
      );

      const wizard = [
        TripEvidenceFlowStep.closeSelfie,
        TripEvidenceFlowStep.closeVehiclePhotos,
        TripEvidenceFlowStep.endOdometer,
      ];
      expect(c.retreatWithin(wizard), isTrue);
      expect(c.vehiclePhotos?.front, '/front.jpg');
      expect(c.advance(), isTrue);
      expect(c.step, TripEvidenceFlowStep.endOdometer);
      expect(c.endOdometerReading, 1042.5);
      expect(c.endOdometerPhotoPath, '/odo.jpg');
      c.dispose();
    });

    test('draft restores photos, odometer, selfie and checklist on reopen', () {
      final trip = sampleTrip(
        category: TripCategory.otherWorks,
        otpRequired: false,
        workType: 'Refuel',
        customChecklistConfig: const [
          CustomChecklistConfigItem(
            id: 'n1',
            label: 'Liters',
            type: CustomChecklistItemType.number,
            required: true,
          ),
        ],
      );
      final first = TripEvidenceFlowController(trip: trip);
      first.startSelfieObjectKey = 'trip-start-selfies/x';
      first.startOdometerReading = 55200;
      first.startOdometerPhotoPath = '/odo.jpg';
      first.setChecklistNumber('n1', '25.5');
      final draft = TripEvidenceDraft.fromFlow(first);

      final second = TripEvidenceFlowController(trip: trip);
      draft.applyTo(second);
      expect(second.startSelfieObjectKey, 'trip-start-selfies/x');
      expect(second.startOdometerReading, 55200);
      expect(second.startOdometerPhotoPath, '/odo.jpg');
      expect(second.checklistNumberInputs['n1'], '25.5');
      first.dispose();
      second.dispose();
    });

    test('failed advance keeps entered state', () {
      final c = TripEvidenceFlowController(trip: sampleTrip());
      c.goTo(TripEvidenceFlowStep.preTripPhotos);
      c.setEvidencePhoto(
        slot: 'front',
        path: '/front.jpg',
        source: EvidenceCaptureSource.camera,
      );
      expect(c.advance(), isFalse);
      expect(c.frontPath, '/front.jpg');
      c.dispose();
    });
  });

  group('Wizard back navigation (widget)', () {
    late Directory tempDir;
    late File sampleImage;

    setUp(() async {
      tempDir = await Directory.systemTemp.createTemp('trips_backnav_test_');
      sampleImage = File('${tempDir.path}/capture.jpg')
        ..writeAsBytesSync([0xFF, 0xD8, 0xFF, 0xD9]);
    });

    tearDown(() async {
      if (await tempDir.exists()) await tempDir.delete(recursive: true);
    });

    testWidgets('START delivery: back from odometer keeps photos and odometer; '
        'leaving and reopening restores them', (tester) async {
      tester.view.physicalSize = const Size(400, 900);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final repo = FakeTripRepository();
      final actions = _actionsFor(repo);
      final trip = sampleTrip(id: 'back-start-1');

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: Builder(
            builder: (context) => Scaffold(
              body: TextButton(
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute(
                    builder: (_) => TripStartEvidenceScreen(
                      trip: trip,
                      actionsController: actions,
                      captureSelfie: (_) async => sampleImage.path,
                      capturePhoto: (_) async => sampleImage.path,
                      deviceLocation: _FakeDeviceLocation(),
                    ),
                  ),
                ),
                child: const Text('open'),
              ),
            ),
          ),
        ),
      );

      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();

      // Selfie -> pre-trip.
      await tester.tap(find.text(TripsStrings.selfieConsentProceed).last);
      await tester.pumpAndSettle();

      // Two of four photos, then back to selfie and forward again.
      for (var i = 0; i < 2; i++) {
        final slot = find.byType(EvidencePhotoSlot).at(i);
        await tester.ensureVisible(slot);
        await tester.tap(slot);
        await tester.pump();
      }
      // Back exits the wizard — the selfie step is locked once uploaded.
      await tester.tap(find.byIcon(Icons.arrow_back_ios_new_rounded));
      await tester.pumpAndSettle();
      expect(find.text('open'), findsOneWidget);
      expect(find.text(TripsStrings.startSelfieTitle), findsNothing);

      // Reopening restores straight to vehicle photos, photos kept.
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
      expect(find.text(TripsStrings.vehiclePhotosTitle), findsWidgets);

      // Finish photos -> odometer; type reading + photo.
      for (var i = 2; i < 4; i++) {
        final slot = find.byType(EvidencePhotoSlot).at(i);
        await tester.ensureVisible(slot);
        await tester.tap(slot);
        await tester.pump();
      }
      await tester.tap(find.text(TripsStrings.continueLabel));
      await tester.pumpAndSettle();
      expect(find.text(TripsStrings.startOdometerTitle), findsOneWidget);
      await tester.enterText(find.byType(AppTextField).first, '55200');
      final odoSlot = find.byType(EvidencePhotoSlot).first;
      await tester.ensureVisible(odoSlot);
      await tester.tap(odoSlot);
      await tester.pump();

      // System back -> vehicle photos (NOT out of the wizard, NOT blank).
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(find.text(TripsStrings.vehiclePhotosTitle), findsWidgets);
      expect(find.byType(EvidencePhotoSlot), findsWidgets);

      // Forward again: odometer text + photo still there.
      await tester.tap(find.text(TripsStrings.continueLabel));
      await tester.pumpAndSettle();
      expect(find.text(TripsStrings.startOdometerTitle), findsOneWidget);
      expect(
        tester
            .widget<AppTextField>(find.byType(AppTextField).first)
            .controller
            .text,
        '55200',
      );

      // Leave the wizard entirely and reopen: draft restores everything.
      await tester.tap(find.byIcon(Icons.arrow_back_ios_new_rounded));
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(Icons.arrow_back_ios_new_rounded));
      await tester.pumpAndSettle();
      expect(find.text('open'), findsOneWidget);

      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
      // Draft resumes on vehicle photos, selfie already uploaded:
      // it must NOT capture/upload the selfie again.
      expect(repo.uploadStartSelfieCallCount, 1);
      expect(find.text(TripsStrings.vehiclePhotosTitle), findsWidgets);

      // Photos retained -> Continue works, odometer text restored too.
      await tester.tap(find.text(TripsStrings.continueLabel));
      await tester.pumpAndSettle();
      expect(find.text(TripsStrings.startOdometerTitle), findsOneWidget);
      expect(
        double.tryParse(
          tester
              .widget<AppTextField>(find.byType(AppTextField).first)
              .controller
              .text,
        ),
        55200,
      );
    });

    testWidgets(
      'CLOSE delivery: back from odometer keeps photos/odometer, saved '
      'screen after submit, OTP closes',
      (tester) async {
        tester.view.physicalSize = const Size(400, 900);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);

        final repo = FakeTripRepository();
        final actions = _actionsFor(repo);
        final trip = sampleTrip(
          id: 'back-close-1',
          status: TripStatus.ongoing,
          category: TripCategory.delivery,
          startOdometerReading: 1000,
        );

        CloseTripResult? result;
        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.lightTheme,
            home: Builder(
              builder: (context) => Scaffold(
                body: TextButton(
                  onPressed: () async {
                    result = await Navigator.of(context).push<CloseTripResult>(
                      MaterialPageRoute(
                        builder: (_) => TripCloseEvidenceScreen(
                          trip: trip,
                          actionsController: actions,
                          captureSelfie: (_) async => sampleImage.path,
                          capturePhoto: (_) async => sampleImage.path,
                          deviceLocation: _FakeDeviceLocation(),
                        ),
                      ),
                    );
                  },
                  child: const Text('open'),
                ),
              ),
            ),
          ),
        );

        await tester.tap(find.text('open'));
        await tester.pumpAndSettle();

        // Selfie -> vehicle photos.
        await tester.tap(find.text(TripsStrings.selfieConsentProceed).last);
        await tester.pumpAndSettle();
        expect(repo.verifyCloseSelfieCallCount, 1);

        for (var i = 0; i < 4; i++) {
          final slot = find.byType(EvidencePhotoSlot).at(i);
          await tester.ensureVisible(slot);
          await tester.tap(slot);
          await tester.pump();
        }
        await tester.tap(find.text(TripsStrings.continueLabel));
        await tester.pumpAndSettle();
        expect(find.text(TripsStrings.endOdometerTitle), findsOneWidget);

        await tester.enterText(find.byType(AppTextField).first, '1042.5');
        final odoSlot = find.byType(EvidencePhotoSlot).first;
        await tester.ensureVisible(odoSlot);
        await tester.tap(odoSlot);
        await tester.pump();

        // Back to vehicle photos, forward again: nothing lost.
        await tester.tap(find.byIcon(Icons.arrow_back_ios_new_rounded));
        await tester.pumpAndSettle();
        expect(find.text(TripsStrings.closeVehiclePhotosTitle), findsOneWidget);
        await tester.tap(find.text(TripsStrings.continueLabel));
        await tester.pumpAndSettle();
        expect(find.text(TripsStrings.endOdometerTitle), findsOneWidget);
        expect(
          tester
              .widget<AppTextField>(find.byType(AppTextField).first)
              .controller
              .text,
          '1042.5',
        );

        // Submit evidence -> SAVED screen (no OTP yet, no blank screen).
        await tester.tap(find.text(TripsStrings.continueLabel));
        await tester.pumpAndSettle();
        expect(repo.submitClosureEvidenceCallCount, 1);
        expect(find.text(TripsStrings.closureEvidenceSavedTitle), findsWidgets);
        expect(find.byType(OtpInputRow), findsNothing);

        // Verify OTP -> OTP screen; back -> saved screen again.
        // (Manual pumps: the OTP screen runs a resend countdown timer.)
        await tester.tap(find.text(TripsStrings.verifyOtpToClose));
        for (var i = 0; i < 12; i++) {
          await tester.pump(const Duration(milliseconds: 60));
        }
        expect(find.byType(OtpInputRow), findsOneWidget);
        await tester.tap(find.byIcon(Icons.arrow_back_ios_new_rounded).first);
        for (var i = 0; i < 12; i++) {
          await tester.pump(const Duration(milliseconds: 60));
        }
        expect(find.text(TripsStrings.closureEvidenceSavedTitle), findsWidgets);

        // Forward to OTP again and close.
        await tester.tap(find.text(TripsStrings.verifyOtpToClose));
        for (var i = 0; i < 12; i++) {
          await tester.pump(const Duration(milliseconds: 60));
        }
        await tester.enterText(find.byType(OtpInputRow), '123456');
        await tester.pump();
        await tester.pump(const Duration(seconds: 5));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Verify'));
        await tester.pumpAndSettle();

        expect(repo.closeCallCount, 1);
        expect(repo.lastCloseRequest?.otp, '123456');
        expect(result, isNotNull);
      },
    );

    testWidgets(
      'start photos do NOT leak into the close wizard for the same trip',
      (tester) async {
        tester.view.physicalSize = const Size(400, 900);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);

        final repo = FakeTripRepository();
        final actions = _actionsFor(repo);
        final trip = sampleTrip(id: 'leak-1');

        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.lightTheme,
            home: Builder(
              builder: (context) => Scaffold(
                body: Column(
                  children: [
                    TextButton(
                      onPressed: () => Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (_) => TripStartEvidenceScreen(
                            trip: trip,
                            actionsController: actions,
                            captureSelfie: (_) async => sampleImage.path,
                            capturePhoto: (_) async => sampleImage.path,
                            deviceLocation: _FakeDeviceLocation(),
                          ),
                        ),
                      ),
                      child: const Text('open-start'),
                    ),
                    TextButton(
                      onPressed: () => Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (_) => TripCloseEvidenceScreen(
                            trip: sampleTrip(
                              id: 'leak-1',
                              status: TripStatus.ongoing,
                              startOdometerReading: 1000,
                            ),
                            actionsController: actions,
                            captureSelfie: (_) async => sampleImage.path,
                            capturePhoto: (_) async => sampleImage.path,
                            deviceLocation: _FakeDeviceLocation(),
                          ),
                        ),
                      ),
                      child: const Text('open-close'),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );

        // Run the full start wizard (selfie + 4 vehicle photos + odometer).
        await tester.tap(find.text('open-start'));
        await tester.pumpAndSettle();
        await tester.tap(find.text(TripsStrings.selfieConsentProceed).last);
        await tester.pumpAndSettle();
        for (var i = 0; i < 4; i++) {
          final slot = find.byType(EvidencePhotoSlot).at(i);
          await tester.ensureVisible(slot);
          await tester.tap(slot);
          await tester.pump();
        }
        await tester.tap(find.text(TripsStrings.continueLabel));
        await tester.pumpAndSettle();
        await tester.enterText(find.byType(AppTextField).first, '1000');
        final odoSlot = find.byType(EvidencePhotoSlot).first;
        await tester.ensureVisible(odoSlot);
        await tester.tap(odoSlot);
        await tester.pump();
        await tester.tap(find.text(TripsStrings.startTrip));
        await tester.pumpAndSettle();
        expect(repo.startCallCount, 1);

        // Open close: selfie first, then vehicle slots must be EMPTY.
        await tester.tap(find.text('open-close'));
        await tester.pumpAndSettle();
        await tester.tap(find.text(TripsStrings.selfieConsentProceed).last);
        await tester.pumpAndSettle();
        expect(find.text(TripsStrings.closeVehiclePhotosTitle), findsOneWidget);
        for (final slot in tester.widgetList<EvidencePhotoSlot>(
          find.byType(EvidencePhotoSlot),
        )) {
          expect(slot.imagePath, isNull);
        }
        // Continue must be blocked until close photos are actually taken.
        await tester.tap(find.text(TripsStrings.continueLabel));
        await tester.pumpAndSettle();
        expect(find.text(TripsStrings.endOdometerTitle), findsNothing);
      },
    );

    testWidgets('CLOSE shows starting reading and rejects end below start', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(400, 900);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final repo = FakeTripRepository();
      final actions = _actionsFor(repo);
      final trip = sampleTrip(
        id: 'odo-check-1',
        status: TripStatus.ongoing,
        startOdometerReading: 1000,
      );

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: TripCloseEvidenceScreen(
            trip: trip,
            actionsController: actions,
            captureSelfie: (_) async => sampleImage.path,
            capturePhoto: (_) async => sampleImage.path,
            deviceLocation: _FakeDeviceLocation(),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(find.text(TripsStrings.selfieConsentProceed).last);
      await tester.pumpAndSettle();
      for (var i = 0; i < 4; i++) {
        final slot = find.byType(EvidencePhotoSlot).at(i);
        await tester.ensureVisible(slot);
        await tester.tap(slot);
        await tester.pump();
      }
      await tester.tap(find.text(TripsStrings.continueLabel));
      await tester.pumpAndSettle();

      // Starting reading is visible above the end-reading field.
      expect(find.text('Starting reading: 1000 km'), findsOneWidget);

      await tester.enterText(find.byType(AppTextField).first, '900');
      final odoSlot = find.byType(EvidencePhotoSlot).first;
      await tester.ensureVisible(odoSlot);
      await tester.tap(odoSlot);
      await tester.pump();
      await tester.tap(find.text(TripsStrings.continueLabel));
      await tester.pumpAndSettle();

      expect(
        find.text(TripsStrings.endOdometerLowerThanStartError),
        findsWidgets,
      );
      expect(repo.submitClosureEvidenceCallCount, 0);
      expect(find.text(TripsStrings.endOdometerTitle), findsOneWidget);
    });

    testWidgets('CLOSE other-works without OTP: no vehicle step, saved screen '
        'closes directly', (tester) async {
      tester.view.physicalSize = const Size(400, 900);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final repo = FakeTripRepository();
      final actions = _actionsFor(repo);
      final trip = sampleTrip(
        id: 'back-close-ow',
        status: TripStatus.ongoing,
        category: TripCategory.otherWorks,
        otpRequired: false,
        workType: 'Refuel',
        startOdometerReading: 500,
      );

      CloseTripResult? result;
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: Builder(
            builder: (context) => Scaffold(
              body: TextButton(
                onPressed: () async {
                  result = await Navigator.of(context).push<CloseTripResult>(
                    MaterialPageRoute(
                      builder: (_) => TripCloseEvidenceScreen(
                        trip: trip,
                        actionsController: actions,
                        captureSelfie: (_) async => sampleImage.path,
                        capturePhoto: (_) async => sampleImage.path,
                        deviceLocation: _FakeDeviceLocation(),
                      ),
                    ),
                  );
                },
                child: const Text('open'),
              ),
            ),
          ),
        ),
      );

      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();

      await tester.tap(find.text(TripsStrings.selfieConsentProceed).last);
      await tester.pumpAndSettle();
      // No vehicle-photo step for B2B OTHER_WORKS.
      expect(find.text(TripsStrings.endOdometerTitle), findsOneWidget);

      await tester.enterText(find.byType(AppTextField).first, '560');
      final odoSlot = find.byType(EvidencePhotoSlot).first;
      await tester.ensureVisible(odoSlot);
      await tester.tap(odoSlot);
      await tester.pump();

      // Back exits the close flow — the selfie step is locked once verified.
      await tester.tap(find.byIcon(Icons.arrow_back_ios_new_rounded));
      await tester.pumpAndSettle();
      expect(find.text('open'), findsOneWidget);
      expect(result, isNull);

      // Reopening skips the verified selfie, back on end odometer.
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
      expect(find.text(TripsStrings.endOdometerTitle), findsOneWidget);

      await tester.tap(find.text(TripsStrings.continueLabel));
      await tester.pumpAndSettle();
      expect(find.text(TripsStrings.closureEvidenceSavedTitle), findsWidgets);

      await tester.tap(find.text(TripsStrings.completeClosure));
      await tester.pumpAndSettle();
      expect(repo.requestClosureOtpCallCount, 0);
      expect(repo.closeCallCount, 1);
      expect(result, isNotNull);
    });
  });
}
