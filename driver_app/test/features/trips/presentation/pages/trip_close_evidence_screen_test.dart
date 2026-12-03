import 'dart:io';

import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/closure_progress.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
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
import 'package:driver_app/features/trips/presentation/pages/evidence/trip_close_evidence_screen.dart';
import 'package:driver_app/shared/widgets/app_text_field.dart';
import 'package:driver_app/shared/widgets/evidence_photo_slot.dart';
import 'package:driver_app/shared/widgets/otp_input_row.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';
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
    submitDiscrepancyExplanationUseCase:
        SubmitDiscrepancyExplanationUseCase(repo),
  );
}

void main() {
  late Directory tempDir;
  late File sampleImage;

  setUp(() async {
    tempDir = await Directory.systemTemp.createTemp('trips_close_ui_test_');
    sampleImage = File('${tempDir.path}/capture.jpg')
      ..writeAsBytesSync([0xFF, 0xD8, 0xFF, 0xD9]);
  });

  tearDown(() async {
    if (await tempDir.exists()) {
      await tempDir.delete(recursive: true);
    }
  });

  testWidgets(
      'full staged closure: selfie -> vehicle photos -> odometer -> PUT closure-evidence -> POST closure-otp -> staged close',
      (tester) async {
    tester.view.physicalSize = const Size(400, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final repo = FakeTripRepository();
    final actions = _actionsFor(repo);
    final trip = sampleTrip(
      id: 'del-close-1',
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

    // Step 1: Close selfie.
    await tester.tap(find.text(TripsStrings.selfieConsentProceed).last);
    await tester.pumpAndSettle();
    expect(repo.verifyCloseSelfieCallCount, 1);

    // Step 2: 4 vehicle photos.
    expect(find.text(TripsStrings.closeVehiclePhotosTitle), findsOneWidget);
    for (var i = 0; i < 4; i++) {
      final slot = find.byType(EvidencePhotoSlot).at(i);
      await tester.ensureVisible(slot);
      await tester.tap(slot);
      await tester.pump();
    }
    await tester.tap(find.text(TripsStrings.continueLabel));
    await tester.pumpAndSettle();

    // Step 3: End odometer -> PUT closure-evidence -> POST closure-otp -> OTP screen.
    expect(find.text(TripsStrings.endOdometerTitle), findsOneWidget);
    await tester.enterText(find.byType(AppTextField).first, '1042.5');
    final odoPhoto = find.byType(EvidencePhotoSlot).first;
    await tester.ensureVisible(odoPhoto);
    await tester.tap(odoPhoto);
    await tester.pump();

    await tester.tap(find.text(TripsStrings.continueLabel));
    for (var i = 0; i < 12; i++) {
      await tester.pump(const Duration(milliseconds: 60));
    }

    // Evidence saved -> saved screen (no auto OTP request / OTP screen).
    expect(repo.submitClosureEvidenceCallCount, 1);
    expect(repo.lastClosureEvidenceRequest?.endOdometerReading, 1042.5);
    expect(repo.requestClosureOtpCallCount, 0);
    expect(find.text(TripsStrings.closureEvidenceSavedTitle), findsWidgets);
    expect(find.byType(OtpInputRow), findsNothing);

    // Step 4: Tap Verify OTP -> request email -> OTP screen -> staged close.
    await tester.tap(find.text(TripsStrings.verifyOtpToClose));
    for (var i = 0; i < 12; i++) {
      await tester.pump(const Duration(milliseconds: 60));
    }
    expect(repo.requestClosureOtpCallCount, 1);
    expect(find.byType(OtpInputRow), findsOneWidget);
    await tester.enterText(find.byType(OtpInputRow), '123456');
    await tester.pump();
    await tester.pump(const Duration(seconds: 5));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Verify'));
    await tester.pumpAndSettle();

    expect(repo.closeCallCount, 1);
    expect(repo.lastCloseRequest?.staged, isTrue);
    expect(repo.lastCloseRequest?.otp, '123456');
    expect(result, isNotNull);
  });

  testWidgets('resumes at CLOSURE_EVIDENCE skipping selfie when hasCloseSelfie is true',
      (tester) async {
    final repo = FakeTripRepository();
    final actions = _actionsFor(repo);
    final trip = sampleTrip(
      id: 'res-ev-1',
      status: TripStatus.ongoing,
      hasCloseSelfie: true,
      closureProgress: const ClosureProgress(
        zeroExpensesConfirmed: true,
        nextStep: ClosureNextStep.closureEvidence,
      ),
    );

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: TripCloseEvidenceScreen(
          trip: trip,
          actionsController: actions,
          capturePhoto: (_) async => sampleImage.path,
          deviceLocation: _FakeDeviceLocation(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text(TripsStrings.closeSelfieTitle), findsNothing);
    expect(find.text(TripsStrings.closeVehiclePhotosTitle), findsOneWidget);
  });

  testWidgets('resumes at REQUEST_OTP and keeps OTP entry usable if email fails',
      (tester) async {
    final repo = FakeTripRepository(
      requestClosureOtpResult: const Left(
        ServerFailure('No contact email on booking'),
      ),
    );
    final actions = _actionsFor(repo);
    final trip = sampleTrip(
      id: 'res-req-otp',
      status: TripStatus.ongoing,
      hasCloseSelfie: true,
      closureProgress: const ClosureProgress(
        savedExpenseCount: 1,
        closureEvidenceSubmitted: true,
        otpRequired: true,
        emailRequestStatus: ClosureEmailStatus.failed,
        nextStep: ClosureNextStep.requestOtp,
      ),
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
    for (var i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 60));
    }

    expect(repo.requestClosureOtpCallCount, 1);
    expect(repo.submitClosureEvidenceCallCount, 0);
    expect(find.byType(OtpInputRow), findsOneWidget);

    await tester.enterText(find.byType(OtpInputRow), '654321');
    await tester.pump();
    await tester.tap(find.text('Verify'));
    await tester.pumpAndSettle();

    expect(repo.closeCallCount, 1);
    expect(repo.lastCloseRequest?.staged, isTrue);
    expect(repo.lastCloseRequest?.otp, '654321');
    expect(result, isNotNull);
  });

  testWidgets('resumes at ENTER_OTP without auto-requesting email until Resend',
      (tester) async {
    final repo = FakeTripRepository();
    final actions = _actionsFor(repo);
    final trip = sampleTrip(
      id: 'res-enter-otp',
      status: TripStatus.ongoing,
      hasCloseSelfie: true,
      closureProgress: const ClosureProgress(
        closureEvidenceSubmitted: true,
        otpRequired: true,
        emailRequestStatus: ClosureEmailStatus.sent,
        nextStep: ClosureNextStep.enterOtp,
      ),
    );

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: Builder(
          builder: (context) => Scaffold(
            body: TextButton(
              onPressed: () async {
                await Navigator.of(context).push<CloseTripResult>(
                  MaterialPageRoute(
                    builder: (_) => TripCloseEvidenceScreen(
                      trip: trip,
                      actionsController: actions,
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
    for (var i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 60));
    }

    expect(repo.requestClosureOtpCallCount, 0);
    expect(find.byType(OtpInputRow), findsOneWidget);
  });

  testWidgets('resumes at READY_TO_CLOSE (OTP optional) and closes with empty staged body',
      (tester) async {
    final repo = FakeTripRepository();
    final actions = _actionsFor(repo);
    final trip = sampleTrip(
      id: 'res-ready',
      status: TripStatus.ongoing,
      category: TripCategory.otherWorks,
      otpRequired: false,
      hasCloseSelfie: true,
      closureProgress: const ClosureProgress(
        zeroExpensesConfirmed: true,
        closureEvidenceSubmitted: true,
        otpRequired: false,
        nextStep: ClosureNextStep.readyToClose,
      ),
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

    expect(repo.submitClosureEvidenceCallCount, 0);
    expect(repo.requestClosureOtpCallCount, 0);
    expect(repo.closeCallCount, 1);
    expect(repo.lastCloseRequest?.staged, isTrue);
    expect(repo.lastCloseRequest?.otp, isNull);
    expect(result, isNotNull);
  });
}
