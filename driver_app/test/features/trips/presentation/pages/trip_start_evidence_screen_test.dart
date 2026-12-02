import 'dart:io';

import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/services/trip_device_location.dart';
import 'package:driver_app/features/trips/domain/usecases/add_trip_expense_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/close_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/start_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/submit_discrepancy_explanation_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/upload_start_selfie_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/verify_close_selfie_usecase.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/pages/evidence/trip_start_evidence_screen.dart';
import 'package:driver_app/shared/widgets/app_text_field.dart';
import 'package:driver_app/shared/widgets/evidence_photo_slot.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../fakes.dart';

class _FakeDeviceLocation implements TripDeviceLocation {
  @override
  Future<TripDeviceLocationResult> currentPosition() async =>
      const TripDeviceLocationResult(
        location: TripLocation(latitude: 9.9772, longitude: 76.2756),
      );
}

TripActionsController _actionsFor(FakeTripRepository repo) {
  return TripActionsController(
    startTripUseCase: StartTripUseCase(repo),
    uploadStartSelfieUseCase: UploadStartSelfieUseCase(repo),
    addExpenseUseCase: AddTripExpenseUseCase(repo),
    verifyCloseSelfieUseCase: VerifyCloseSelfieUseCase(repo),
    closeTripUseCase: CloseTripUseCase(repo),
    submitDiscrepancyExplanationUseCase:
        SubmitDiscrepancyExplanationUseCase(repo),
  );
}

void main() {
  late Directory tempDir;
  late File sampleImage;

  setUp(() async {
    tempDir = await Directory.systemTemp.createTemp('trips_start_ui_test_');
    sampleImage = File('${tempDir.path}/capture.jpg')
      ..writeAsBytesSync([0xFF, 0xD8, 0xFF, 0xD9]);
  });

  tearDown(() async {
    if (await tempDir.exists()) {
      await tempDir.delete(recursive: true);
    }
  });

  testWidgets(
      'OTHER_WORKS renders all 4 dynamic checklist types, enforces required, and submits customChecklistItems',
      (tester) async {
    tester.view.physicalSize = const Size(400, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final repo = FakeTripRepository();
    final actions = _actionsFor(repo);
    final trip = sampleTrip(
      id: 'ow-1',
      status: TripStatus.assigned,
      category: TripCategory.otherWorks,
      otpRequired: false,
      workType: 'Refuel',
      customChecklistConfig: const [
        CustomChecklistConfigItem(
          id: 'chk-1',
          label: 'Confirm tank cap',
          type: CustomChecklistItemType.checkbox,
          required: true,
        ),
        CustomChecklistConfigItem(
          id: 'chk-2',
          label: 'Upload fuel bill photo',
          type: CustomChecklistItemType.photo,
          required: true,
        ),
        CustomChecklistConfigItem(
          id: 'chk-3',
          label: 'Liters filled',
          type: CustomChecklistItemType.number,
          required: true,
        ),
        CustomChecklistConfigItem(
          id: 'chk-4',
          label: 'Attendant name',
          type: CustomChecklistItemType.text,
          required: false,
        ),
      ],
    );

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: TripStartEvidenceScreen(
          trip: trip,
          actionsController: actions,
          captureSelfie: (_) async => sampleImage.path,
          capturePhoto: (_) async => sampleImage.path,
          deviceLocation: _FakeDeviceLocation(),
        ),
      ),
    );

    // Step 1: Start selfie.
    await tester.tap(find.text(TripsStrings.selfieConsentProceed).last);
    await tester.pumpAndSettle();
    ScaffoldMessenger.of(tester.element(find.byType(TripStartEvidenceScreen)))
        .clearSnackBars();
    await tester.pumpAndSettle();

    // Step 2: Pre-trip dynamic checklist (no vehicle photos).
    expect(find.text(TripsStrings.preTripPhotosTitle), findsOneWidget);
    expect(find.text(TripsStrings.vehiclePhotosTitle), findsNothing);
    expect(find.text('Refuel'), findsOneWidget);
    expect(find.text('Confirm tank cap *'), findsOneWidget);
    expect(find.text('Upload fuel bill photo *'), findsOneWidget);
    expect(find.text('Liters filled *'), findsOneWidget);
    expect(find.text('Attendant name'), findsOneWidget);

    // Cannot continue before required items are completed.
    await tester.tap(find.text(TripsStrings.continueLabel));
    await tester.pump();
    expect(find.text(TripsStrings.startOdometerTitle), findsNothing);
    ScaffoldMessenger.of(tester.element(find.byType(TripStartEvidenceScreen)))
        .clearSnackBars();
    await tester.pumpAndSettle();

    // Complete checkbox, photo, and number; leave optional text empty.
    await tester.tap(find.byKey(const ValueKey('checklist_checkbox_chk-1')));
    await tester.pump();

    final photoFinder = find.descendant(
      of: find.byKey(const ValueKey('checklist_photo_chk-2')),
      matching: find.byType(EvidencePhotoSlot),
    );
    await tester.ensureVisible(photoFinder);
    await tester.tap(photoFinder);
    await tester.pump();

    // Still blocked while required number is empty.
    await tester.tap(find.text(TripsStrings.continueLabel));
    await tester.pump();
    expect(find.text(TripsStrings.startOdometerTitle), findsNothing);
    ScaffoldMessenger.of(tester.element(find.byType(TripStartEvidenceScreen)))
        .clearSnackBars();
    await tester.pumpAndSettle();

    final numberField = find.descendant(
      of: find.byKey(const ValueKey('checklist_number_chk-3')),
      matching: find.byType(EditableText),
    );
    await tester.ensureVisible(numberField);
    await tester.enterText(numberField, '25.5');
    await tester.pump();

    // Advance to Start odometer.
    await tester.tap(find.text(TripsStrings.continueLabel));
    await tester.pumpAndSettle();
    expect(find.text(TripsStrings.startOdometerTitle), findsOneWidget);

    await tester.drag(find.byType(ListView), const Offset(0, 500));
    await tester.pumpAndSettle();

    // Enter odometer reading + capture odometer photo.
    final odoField = find.byType(AppTextField).first;
    await tester.ensureVisible(odoField);
    await tester.enterText(odoField, '55200');
    final odoPhoto = find.byType(EvidencePhotoSlot).first;
    await tester.ensureVisible(odoPhoto);
    await tester.tap(odoPhoto);
    await tester.pump();

    // Start trip.
    await tester.tap(find.text(TripsStrings.startTrip));
    await tester.pumpAndSettle();

    expect(repo.startCallCount, 1);
    final sent = repo.lastStartRequest!;
    expect(sent.vehiclePhotos, isNull);
    expect(sent.startOdometerReading, 55200);
    expect(sent.customChecklistItems, hasLength(4));
    expect(sent.customChecklistItems![0].toJson(), {
      'id': 'chk-1',
      'label': 'Confirm tank cap',
      'type': 'checkbox',
      'completed': true,
    });
    expect(sent.customChecklistItems![1].toJson(), {
      'id': 'chk-2',
      'label': 'Upload fuel bill photo',
      'type': 'photo',
      'completed': true,
      'photoPath': sampleImage.path,
    });
    expect(sent.customChecklistItems![2].toJson(), {
      'id': 'chk-3',
      'label': 'Liters filled',
      'type': 'number',
      'completed': true,
      'value': 25.5,
    });
    expect(sent.customChecklistItems![3].toJson(), {
      'id': 'chk-4',
      'label': 'Attendant name',
      'type': 'text',
      'completed': false,
    });
  });

  testWidgets('DELIVERY shows vehicle photos and omits custom checklist',
      (tester) async {
    final repo = FakeTripRepository();
    final actions = _actionsFor(repo);
    final trip = sampleTrip(
      id: 'del-1',
      status: TripStatus.assigned,
      category: TripCategory.delivery,
    );

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: TripStartEvidenceScreen(
          trip: trip,
          actionsController: actions,
          captureSelfie: (_) async => sampleImage.path,
          capturePhoto: (_) async => sampleImage.path,
          deviceLocation: _FakeDeviceLocation(),
        ),
      ),
    );

    await tester.tap(find.text(TripsStrings.selfieConsentProceed).last);
    await tester.pumpAndSettle();

    expect(find.text(TripsStrings.vehiclePhotosTitle), findsOneWidget);
    expect(find.text(TripsStrings.customChecklistTitle), findsNothing);
  });
}
