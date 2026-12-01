import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/usecases/add_trip_expense_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/close_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/get_driver_trips_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/start_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/submit_discrepancy_explanation_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/upload_start_selfie_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/verify_close_selfie_usecase.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_details/trip_details_screen.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_details_header.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

TripActionsController _actions(FakeTripRepository repo) {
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
  TestWidgetsFlutterBinding.ensureInitialized();

  group('TripDetailsScreen pull-to-refresh', () {
    testWidgets('exposes RefreshIndicator on trip details', (tester) async {
      tester.view.physicalSize = const Size(390 * 3, 844 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);

      final repo = FakeTripRepository();
      final trip = sampleTrip(status: TripStatus.assigned);

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: TripDetailsScreen(
            trip: trip,
            onTripUpdated: (_) {},
            actionsController: _actions(repo),
            getDriverTrips: GetDriverTripsUseCase(repo),
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));

      expect(find.byType(RefreshIndicator), findsOneWidget);
    });

    testWidgets('updates the open trip after a successful refresh', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(390 * 3, 844 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);

      final initial = sampleTrip(
        id: 'hd-1024',
        code: 'HD-1024',
        status: TripStatus.assigned,
        contactName: 'Old Contact',
      );
      final refreshed = sampleTrip(
        id: 'hd-1024',
        code: 'HD-1024',
        status: TripStatus.assigned,
        contactName: 'New Contact',
      );

      final repo = FakeTripRepository(tripsResult: Right([refreshed]));
      Trip? emitted;

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: TripDetailsScreen(
            trip: initial,
            onTripUpdated: (t) => emitted = t,
            actionsController: _actions(repo),
            getDriverTrips: GetDriverTripsUseCase(repo),
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));

      expect(find.textContaining('Old Contact'), findsWidgets);

      await tester.fling(
        find.byType(RefreshIndicator),
        const Offset(0, 400),
        1000,
      );
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));
      await tester.pumpAndSettle();

      expect(emitted?.contactName, 'New Contact');
      expect(find.byType(TripDetailsHeader), findsOneWidget);
    });

    testWidgets('shows an error snackbar when refresh fails', (tester) async {
      tester.view.physicalSize = const Size(390 * 3, 844 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);

      final repo = FakeTripRepository(
        tripsResult: const Left(NetworkFailure('No internet connection')),
      );

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: TripDetailsScreen(
            trip: sampleTrip(status: TripStatus.assigned),
            onTripUpdated: (_) {},
            actionsController: _actions(repo),
            getDriverTrips: GetDriverTripsUseCase(repo),
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));

      await tester.fling(
        find.byType(RefreshIndicator),
        const Offset(0, 400),
        1000,
      );
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));
      await tester.pumpAndSettle();

      expect(find.text('No internet connection'), findsOneWidget);
    });

    testWidgets('pops when the open trip is no longer in the list', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(390 * 3, 844 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);

      final repo = FakeTripRepository(
        tripsResult: Right([
          sampleTrip(id: 'other-trip', code: 'HD-9999'),
        ]),
      );

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: Navigator(
            onGenerateRoute: (_) => MaterialPageRoute<void>(
              builder: (_) => TripDetailsScreen(
                trip: sampleTrip(id: 'hd-1024', code: 'HD-1024'),
                onTripUpdated: (_) {},
                actionsController: _actions(repo),
                getDriverTrips: GetDriverTripsUseCase(repo),
              ),
            ),
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));

      expect(find.byType(TripDetailsScreen), findsOneWidget);

      await tester.fling(
        find.byType(RefreshIndicator),
        const Offset(0, 400),
        1000,
      );
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));
      await tester.pumpAndSettle();

      expect(find.byType(TripDetailsScreen), findsNothing);
    });
  });
}
