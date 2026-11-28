import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/usecases/add_trip_expense_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/close_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/raise_concern_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/report_emergency_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/start_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/submit_discrepancy_explanation_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/upload_start_selfie_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/verify_close_selfie_usecase.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeTripRepository repo;
  late TripActionsController actions;

  setUp(() {
    repo = FakeTripRepository(
      closeResult: Right(
        CloseTripResult(
          trip: sampleTrip(status: TripStatus.closed),
          walletCreditAmount: 855,
          payoutHoldStatus: TripPayoutHoldStatus.held,
          explanationRequired: true,
          discrepancyPercent: 25.66,
        ),
      ),
    );
    actions = TripActionsController(
      startTripUseCase: StartTripUseCase(repo),
      uploadStartSelfieUseCase: UploadStartSelfieUseCase(repo),
      addExpenseUseCase: AddTripExpenseUseCase(repo),
      raiseConcernUseCase: RaiseConcernUseCase(repo),
      reportEmergencyUseCase: ReportEmergencyUseCase(repo),
      verifyCloseSelfieUseCase: VerifyCloseSelfieUseCase(repo),
      closeTripUseCase: CloseTripUseCase(repo),
      submitDiscrepancyExplanationUseCase:
          SubmitDiscrepancyExplanationUseCase(repo),
    );
  });

  test('closeTrip does not require client-side explanation', () async {
    final result = await actions.closeTrip(
      trip: sampleTrip(
        status: TripStatus.ongoing,
        startOdometerReading: 1000,
      ),
      request: const CloseTripRequest(
        endOdometerReading: 1045,
        endOdometerPhotoPath: 'end.jpg',
        otp: '123456',
        gpsDistanceKm: null,
        gpsSignalPoor: true,
      ),
    );

    expect(result.isRight(), isTrue);
    expect(result.getRight().toNullable()?.explanationRequired, isTrue);
    expect(repo.lastCloseRequest?.driverExplanation, isNull);
  });

  test('submitDiscrepancyExplanation forwards trimmed body', () async {
    final result = await actions.submitDiscrepancyExplanation(
      tripId: 't1',
      driverExplanation: 'Highway diversion near Hebbal forced a longer detour.',
    );

    expect(result.isRight(), isTrue);
    expect(repo.discrepancyExplanationCallCount, 1);
    expect(
      repo.lastDriverExplanation,
      'Highway diversion near Hebbal forced a longer detour.',
    );
  });

  test('submitDiscrepancyExplanation rejects short text before remote', () async {
    final result = await actions.submitDiscrepancyExplanation(
      tripId: 't1',
      driverExplanation: 'short',
    );

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    expect(repo.discrepancyExplanationCallCount, 0);
  });
}
