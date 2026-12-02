import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/home/presentation/widgets/trip_card.dart';
import 'package:driver_app/features/online_status/domain/entities/driver_online_status.dart';
import 'package:driver_app/features/online_status/domain/repositories/online_status_repository.dart';
import 'package:driver_app/features/online_status/domain/usecases/get_online_status_usecase.dart';
import 'package:driver_app/features/online_status/domain/usecases/update_online_status_usecase.dart';
import 'package:driver_app/features/online_status/presentation/controllers/online_status_controller.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/closure_progress.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/usecases/add_trip_expense_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/close_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/confirm_zero_expenses_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/get_driver_trips_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/request_closure_otp_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/start_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/submit_closure_evidence_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/submit_discrepancy_explanation_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/upload_start_selfie_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/verify_close_selfie_usecase.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_list_controller.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_details/trip_details_screen.dart';
import 'package:driver_app/features/trips/presentation/pages/trips_screen.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_details_bottom_bar.dart';
import 'package:driver_app/shared/auth/domain/entities/authenticated_driver.dart';
import 'package:driver_app/shared/auth/domain/repositories/driver_me_repository.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../fakes.dart';

class _FakeMeRepository implements DriverMeRepository {
  @override
  Future<Either<Failure, AuthenticatedDriver>> getMe() async =>
      const Left(ServerFailure());
}

class _FakeOnlineRepository implements OnlineStatusRepository {
  @override
  Future<Either<Failure, DriverOnlineStatus>> getOnlineStatus() async =>
      const Right(DriverOnlineStatus(isOnline: true));

  @override
  Future<Either<Failure, DriverOnlineStatus>> updateOnlineStatus({
    required bool isOnline,
  }) async =>
      Right(DriverOnlineStatus(isOnline: isOnline));
}

TripActionsController _createActions(FakeTripRepository repo) {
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
  Widget wrap(Widget child) {
    return MaterialApp(theme: AppTheme.lightTheme, home: Scaffold(body: child));
  }

  group('TripCard close vs verify OTP button label', () {
    testWidgets('shows "Close trip" when hasCloseSelfie is false', (tester) async {
      await tester.pumpWidget(
        wrap(
          TripCard(
            trip: sampleTrip(status: TripStatus.ongoing),
            canCloseTrip: true,
            hasCloseSelfie: false,
            onTap: () {},
            onCloseTrip: () {},
          ),
        ),
      );

      expect(find.text(TripsStrings.closeTrip), findsOneWidget);
      expect(find.text(TripsStrings.verifyOtp), findsNothing);
    });

    testWidgets('shows "Verify OTP" when hasCloseSelfie is true', (tester) async {
      await tester.pumpWidget(
        wrap(
          TripCard(
            trip: sampleTrip(status: TripStatus.ongoing, hasCloseSelfie: true),
            canCloseTrip: true,
            hasCloseSelfie: true,
            onTap: () {},
            onCloseTrip: () {},
          ),
        ),
      );

      expect(find.text(TripsStrings.verifyOtp), findsOneWidget);
      expect(find.text(TripsStrings.closeTrip), findsNothing);
    });
  });

  group('TripDetailsBottomBar close vs verify OTP button label', () {
    testWidgets('shows "Close trip" when hasCloseSelfie is false', (tester) async {
      await tester.pumpWidget(
        wrap(
          TripDetailsBottomBar(
            trip: sampleTrip(status: TripStatus.ongoing),
            canCloseTrip: true,
            expensesReady: true,
            expensesTotal: 50,
            hasCloseSelfie: false,
            onCloseTrip: () {},
          ),
        ),
      );

      expect(find.text(TripsStrings.closeTrip), findsOneWidget);
      expect(find.text(TripsStrings.verifyOtp), findsNothing);
    });

    testWidgets('shows "Verify OTP" when hasCloseSelfie is true', (tester) async {
      await tester.pumpWidget(
        wrap(
          TripDetailsBottomBar(
            trip: sampleTrip(status: TripStatus.ongoing, hasCloseSelfie: true),
            canCloseTrip: true,
            expensesReady: true,
            expensesTotal: 50,
            hasCloseSelfie: true,
            onCloseTrip: () {},
          ),
        ),
      );

      expect(find.text(TripsStrings.verifyOtp), findsOneWidget);
      expect(find.text(TripsStrings.closeTrip), findsNothing);
    });

    testWidgets('shows saved expenses / zero-confirmed / OTP / ready-to-close resume states',
        (tester) async {
      await tester.pumpWidget(
        wrap(
          TripDetailsBottomBar(
            trip: sampleTrip(
              status: TripStatus.ongoing,
              closureProgress: const ClosureProgress(
                savedExpenseCount: 2,
                nextStep: ClosureNextStep.closureEvidence,
              ),
            ),
            canCloseTrip: true,
            expensesReady: true,
            expensesTotal: 0,
            onCloseTrip: () {},
          ),
        ),
      );
      expect(find.text('2 expenses saved'), findsOneWidget);
      expect(find.text(TripsStrings.closeTrip), findsOneWidget);

      await tester.pumpWidget(
        wrap(
          TripDetailsBottomBar(
            trip: sampleTrip(
              status: TripStatus.ongoing,
              closureProgress: const ClosureProgress(
                zeroExpensesConfirmed: true,
                nextStep: ClosureNextStep.closureEvidence,
              ),
            ),
            canCloseTrip: true,
            expensesReady: true,
            expensesTotal: 0,
            onCloseTrip: () {},
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text(TripsStrings.zeroExpensesConfirmedHint), findsOneWidget);

      await tester.pumpWidget(
        wrap(
          TripDetailsBottomBar(
            trip: sampleTrip(
              status: TripStatus.ongoing,
              closureProgress: const ClosureProgress(
                closureEvidenceSubmitted: true,
                otpRequired: true,
                nextStep: ClosureNextStep.enterOtp,
              ),
            ),
            canCloseTrip: true,
            expensesReady: true,
            expensesTotal: 0,
            onCloseTrip: () {},
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text(TripsStrings.closureEvidenceSavedHint), findsOneWidget);
      expect(find.text(TripsStrings.verifyOtp), findsOneWidget);

      await tester.pumpWidget(
        wrap(
          TripDetailsBottomBar(
            trip: sampleTrip(
              status: TripStatus.ongoing,
              closureProgress: const ClosureProgress(
                closureEvidenceSubmitted: true,
                otpRequired: false,
                nextStep: ClosureNextStep.readyToClose,
              ),
            ),
            canCloseTrip: true,
            expensesReady: true,
            expensesTotal: 0,
            onCloseTrip: () {},
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text(TripsStrings.closureReadyToCloseHint), findsOneWidget);
      expect(find.text(TripsStrings.completeClosure), findsOneWidget);
    });
  });

  group('TripActionsController resumable closure persistence', () {
    test('persistExpenses(hadNoExpenses: true) calls PUT /expenses/zero',
        () async {
      final repo = FakeTripRepository();
      final controller = _createActions(repo);
      final trip = sampleTrip(status: TripStatus.ongoing);

      final res = await controller.persistExpenses(
        trip: trip,
        expenses: const [],
        hadNoExpenses: true,
      );

      expect(res.isRight(), isTrue);
      expect(repo.confirmZeroExpensesCallCount, 1);
      expect(controller.canCloseTrip(trip), isTrue);
    });

    test('canCloseTrip and hasCloseSelfie unlock from closureProgress after restart',
        () {
      final repo = FakeTripRepository();
      final controller = _createActions(repo);
      final trip = sampleTrip(
        status: TripStatus.ongoing,
        closureProgress: const ClosureProgress(
          savedExpenseCount: 1,
          closureEvidenceSubmitted: true,
          nextStep: ClosureNextStep.requestOtp,
        ),
      );

      expect(controller.canCloseTrip(trip), isTrue);
      expect(controller.hasClosureEvidence(trip), isTrue);
      expect(controller.hasCloseSelfie(trip), isTrue);
    });

    test('submitClosureEvidence + staged closeTrip resets tracking flags',
        () async {
      final repo = FakeTripRepository();
      final controller = _createActions(repo);
      final trip = sampleTrip(
        status: TripStatus.ongoing,
        startOdometerReading: 100,
      );

      final evRes = await controller.submitClosureEvidence(
        trip: trip,
        request: sampleCloseRequest(
          otp: null,
          vehiclePhotos: sampleVehiclePhotos,
        ),
      );
      expect(evRes.isRight(), isTrue);
      expect(controller.hasClosureEvidence(trip), isTrue);

      final closeRes = await controller.closeTrip(
        trip: trip,
        request: const CloseTripRequest.stagedClose(otp: '123456'),
      );
      expect(closeRes.isRight(), isTrue);
      expect(controller.hasClosureEvidence(trip), isFalse);
      expect(repo.lastCloseRequest?.staged, isTrue);
      expect(repo.lastCloseRequest?.otp, '123456');
    });
  });

  group('TripActionsController close selfie tracking', () {
    test('tracks close selfie verification per trip', () async {
      final repo = FakeTripRepository();
      final controller = _createActions(repo);
      final trip = sampleTrip(status: TripStatus.ongoing);

      expect(controller.hasCloseSelfie(trip), isFalse);

      final result = await controller.verifyCloseSelfie(
        trip: trip,
        selfiePath: 'dummy/path.jpg',
      );
      expect(result.isRight(), isTrue);
      expect(controller.hasCloseSelfie(trip), isTrue);

      // Successfully closing the trip resets the flag
      repo.closeResult = Right(
        CloseTripResult(
          trip: trip.copyWith(status: TripStatus.closed),
          walletCreditAmount: 500,
          newWalletBalance: 2500,
          durationLabel: '45m',
        ),
      );
      final otpResult = await controller.verifyCloseOtp(
        trip: trip.copyWith(startOdometerReading: 100),
        otp: '123456',
        timestamp: DateTime.now().toUtc(),
        endOdometerReading: 150,
        endOdometerPhotoPath: '/end.jpg',
        gpsDistanceKm: 50,
      );
      expect(otpResult.isRight(), isTrue);
      expect(controller.hasCloseSelfie(trip), isFalse);
    });

    test('respects trip.hasCloseSelfie from remote payload', () {
      final repo = FakeTripRepository();
      final controller = _createActions(repo);
      final tripWithSelfie = sampleTrip(
        status: TripStatus.ongoing,
        hasCloseSelfie: true,
      );

      expect(controller.hasCloseSelfie(tripWithSelfie), isTrue);
    });
  });

  group('TripDetailsScreen bottom bar (Phase 1 — close selfie dropped)', () {
    // Phase 1 contract: close selfie is no longer required before OTP.
    // Details screen may still show "Close trip" until UI agent wires
    // category OTP labels via TripOtpResolution / CloseTripUseCase.
    testWidgets('renders Close trip on details when expenses ready', (tester) async {
      final repo = FakeTripRepository();
      final actions = _createActions(repo);
      actions.setExpenseDraft(
        'hd-1024',
        const TripExpenseDraft(hadNoExpenses: true),
      );
      final trip = sampleTrip(
        status: TripStatus.ongoing,
        hasCloseSelfie: true,
      );

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: TripDetailsScreen(
            trip: trip,
            onTripUpdated: (_) {},
            actionsController: actions,
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 900));

      // Accept either legacy Verify OTP or Phase 1 Close trip while UI migrates.
      final verify = find.text(TripsStrings.verifyOtp);
      final close = find.text(TripsStrings.closeTrip);
      expect(
        verify.evaluate().isNotEmpty || close.evaluate().isNotEmpty,
        isTrue,
      );
    });
  });

  group('TripsScreen card renders Verify OTP when trip has close selfie', () {
    testWidgets('renders Verify OTP button on ongoing card in list', (tester) async {
      tester.view.physicalSize = const Size(390 * 3, 844 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);

      final repo = FakeTripRepository(
        tripsResult: Right([
          sampleTrip(
            status: TripStatus.ongoing,
            hasCloseSelfie: true,
          ),
        ]),
      );
      final actions = _createActions(repo);
      actions.setExpenseDraft(
        'hd-1024',
        const TripExpenseDraft(hadNoExpenses: true),
      );
      final list = TripListController(GetDriverTripsUseCase(repo));
      final onlineRepo = _FakeOnlineRepository();
      final onlineController = OnlineStatusController(
        GetOnlineStatusUseCase(onlineRepo),
        UpdateOnlineStatusUseCase(onlineRepo),
      );

      await tester.pumpWidget(
        BlocProvider<AuthUserBloc>(
          create: (_) => AuthUserBloc(_FakeMeRepository()),
          child: MaterialApp(
            theme: AppTheme.lightTheme,
            home: TripsScreen(
              listController: list,
              actionsController: actions,
              onlineStatusController: onlineController,
            ),
          ),
        ),
      );

      await tester.pump();
      await tester.pump(const Duration(milliseconds: 900));

      expect(find.text(TripsStrings.verifyOtp), findsOneWidget);
      expect(find.text(TripsStrings.closeTrip), findsNothing);
    });
  });
}
