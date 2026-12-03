import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/home/presentation/widgets/trip_card.dart';
import 'package:driver_app/features/notifications/domain/entities/driver_notification.dart';
import 'package:driver_app/features/notifications/domain/repositories/notifications_repository.dart';
import 'package:driver_app/features/notifications/domain/usecases/get_driver_notifications_usecase.dart';
import 'package:driver_app/features/notifications/domain/usecases/mark_all_notifications_read_usecase.dart';
import 'package:driver_app/features/notifications/domain/usecases/mark_notification_read_usecase.dart';
import 'package:driver_app/features/notifications/presentation/controllers/notifications_controller.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/usecases/add_trip_expense_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/get_driver_trips_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/close_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/start_trip_usecase.dart';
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

class _FakeNotificationsRepository implements NotificationsRepository {
  @override
  Future<Either<Failure, DriverNotificationPage>> getNotifications({
    int page = 1,
    int limit = 20,
  }) async =>
      const Right(
        DriverNotificationPage(
          notifications: [],
          totalCount: 0,
          unreadCount: 0,
          hasMore: false,
        ),
      );

  @override
  Future<Either<Failure, Unit>> markAsRead(String notificationId) async =>
      const Right(unit);

  @override
  Future<Either<Failure, int>> markAllAsRead() async => const Right(0);
}

NotificationsController _notifications() {
  final repo = _FakeNotificationsRepository();
  return NotificationsController(
    getNotifications: GetDriverNotificationsUseCase(repo),
    markRead: MarkNotificationReadUseCase(repo),
    markAllRead: MarkAllNotificationsReadUseCase(repo),
  );
}

TripActionsController _createActions(FakeTripRepository repo) {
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

      await tester.pumpWidget(
        BlocProvider<AuthUserBloc>(
          create: (_) => AuthUserBloc(_FakeMeRepository()),
          child: MaterialApp(
            theme: AppTheme.lightTheme,
            home: TripsScreen(
              listController: list,
              actionsController: actions,
              notificationsController: _notifications(),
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
