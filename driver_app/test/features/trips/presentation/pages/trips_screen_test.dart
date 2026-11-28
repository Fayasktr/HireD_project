import 'dart:async';

import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/home/presentation/widgets/trip_card.dart';
import 'package:driver_app/features/online_status/domain/entities/driver_online_status.dart';
import 'package:driver_app/features/online_status/domain/repositories/online_status_repository.dart';
import 'package:driver_app/features/online_status/domain/usecases/get_online_status_usecase.dart';
import 'package:driver_app/features/online_status/domain/usecases/update_online_status_usecase.dart';
import 'package:driver_app/features/online_status/presentation/controllers/online_status_controller.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/usecases/add_trip_expense_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/get_driver_trips_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/raise_concern_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/report_emergency_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/close_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/start_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/submit_discrepancy_explanation_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/upload_start_selfie_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/verify_close_selfie_usecase.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_list_controller.dart';
import 'package:driver_app/features/trips/presentation/pages/trips_screen.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_filter_chips.dart';
import 'package:driver_app/features/trips/presentation/widgets/trips_list/trips_list_skeleton.dart';
import 'package:driver_app/shared/auth/domain/entities/authenticated_driver.dart';
import 'package:driver_app/shared/auth/domain/repositories/driver_me_repository.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

class _FakeMeRepository implements DriverMeRepository {
  @override
  Future<Either<Failure, AuthenticatedDriver>> getMe() async =>
      const Left(ServerFailure());
}

class _FakeOnlineRepository implements OnlineStatusRepository {
  _FakeOnlineRepository({required this.online});

  final bool online;

  @override
  Future<Either<Failure, DriverOnlineStatus>> getOnlineStatus() async =>
      Right(DriverOnlineStatus(isOnline: online));

  @override
  Future<Either<Failure, DriverOnlineStatus>> updateOnlineStatus({
    required bool isOnline,
  }) async =>
      Right(DriverOnlineStatus(isOnline: isOnline));
}

/// Trip repository whose first response can be held back by a completer.
class _GatedTripRepository extends FakeTripRepository {
  _GatedTripRepository({super.tripsResult});

  Completer<void>? gate;
  int loadCount = 0;

  @override
  Future<Either<Failure, List<Trip>>> getDriverTrips() async {
    loadCount++;
    final pending = gate;
    if (pending != null) await pending.future;
    return super.getDriverTrips();
  }
}

TripActionsController _actions(FakeTripRepository repo) => TripActionsController(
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

/// Pumps frames without `pumpAndSettle`: the live dot and skeleton shimmer
/// animate forever.
Future<void> _settle(WidgetTester tester) async {
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 900));
}

Future<(_GatedTripRepository, TripListController)> _pumpScreen(
  WidgetTester tester, {
  required _GatedTripRepository repo,
  bool online = true,
}) async {
  tester.view.physicalSize = const Size(390 * 3, 844 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);

  final list = TripListController(GetDriverTripsUseCase(repo));
  final onlineRepo = _FakeOnlineRepository(online: online);
  final onlineController = OnlineStatusController(
    GetOnlineStatusUseCase(onlineRepo),
    UpdateOnlineStatusUseCase(onlineRepo),
  );

  await tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.lightTheme,
      home: BlocProvider<AuthUserBloc>(
        create: (_) => AuthUserBloc(_FakeMeRepository()),
        child: TripsScreen(
          listController: list,
          actionsController: _actions(repo),
          onlineStatusController: onlineController,
        ),
      ),
    ),
  );
  return (repo, list);
}

Trip _trip(String id, TripStatus status, {bool today = false}) =>
    sampleTrip(id: id, code: 'HD-$id', status: status)
        .copyWith(isToday: today);

void main() {
  group('TripsScreen states', () {
    testWidgets('should show the skeleton while the first load is pending',
        (tester) async {
      final repo = _GatedTripRepository(tripsResult: const Right([]))
        ..gate = Completer<void>();
      await _pumpScreen(tester, repo: repo);
      await tester.pump();

      expect(find.byType(TripsListSkeleton), findsOneWidget);

      repo.gate!.complete();
      await _settle(tester);

      expect(find.byType(TripsListSkeleton), findsNothing);
      expect(find.text(TripsStrings.emptyTitle), findsOneWidget);
    });

    testWidgets('should show the generic empty state when there are no trips',
        (tester) async {
      await _pumpScreen(
        tester,
        repo: _GatedTripRepository(tripsResult: const Right([])),
      );
      await _settle(tester);

      expect(find.text(TripsStrings.emptyTitle), findsOneWidget);
      expect(find.text(TripsStrings.emptySubtitle), findsOneWidget);
    });

    testWidgets('should show an offline error with retry when load fails',
        (tester) async {
      final repo = _GatedTripRepository(
        tripsResult: const Left(NetworkFailure()),
      );
      await _pumpScreen(tester, repo: repo);
      await _settle(tester);

      expect(find.text(TripsStrings.errorNoInternetTitle), findsOneWidget);
      expect(find.text(TripsStrings.tryAgain), findsOneWidget);
      final before = repo.loadCount;

      repo.tripsResult = Right([_trip('a', TripStatus.assigned)]);
      await tester.tap(find.text(TripsStrings.tryAgain));
      await _settle(tester);

      expect(repo.loadCount, before + 1);
      expect(find.byType(TripCard), findsOneWidget);
      expect(find.text(TripsStrings.errorNoInternetTitle), findsNothing);
    });

    testWidgets('should show a server error message for other failures',
        (tester) async {
      await _pumpScreen(
        tester,
        repo: _GatedTripRepository(
          tripsResult: const Left(ServerFailure('Trips are down')),
        ),
      );
      await _settle(tester);

      expect(find.text(TripsStrings.errorTitle), findsOneWidget);
      expect(find.text('Trips are down'), findsOneWidget);
    });

    testWidgets('should group trips into current, today and upcoming',
        (tester) async {
      await _pumpScreen(
        tester,
        repo: _GatedTripRepository(
          tripsResult: Right([
            _trip('on', TripStatus.ongoing, today: true),
            _trip('td', TripStatus.assigned, today: true),
            _trip('up', TripStatus.assigned),
          ]),
        ),
      );
      tester.view.physicalSize = const Size(390 * 3, 1600 * 3);
      await _settle(tester);

      expect(find.byType(TripCard), findsNWidgets(3));
      expect(find.text(TripsStrings.currentTrip), findsOneWidget);
      // Chip label + section title.
      expect(find.text(TripsStrings.todaySection), findsNWidgets(2));
      expect(find.text(TripsStrings.upcomingSection), findsNWidgets(2));
    });

    testWidgets('should show filter-specific copy when a filter has no trips',
        (tester) async {
      await _pumpScreen(
        tester,
        repo: _GatedTripRepository(
          tripsResult: Right([_trip('up', TripStatus.assigned)]),
        ),
      );
      await _settle(tester);

      // Later chips sit off-screen in the horizontal list.
      await tester.drag(find.byType(TripFilterChips), const Offset(-400, 0));
      await _settle(tester);

      await tester.tap(find.text(TripsStrings.filterOngoing));
      await _settle(tester);

      expect(find.text(TripsStrings.emptyOngoingTitle), findsOneWidget);
      expect(find.byType(TripCard), findsNothing);

      await tester.tap(find.text(TripsStrings.filterToday));
      await _settle(tester);

      expect(find.text(TripsStrings.emptyTodayTitle), findsOneWidget);
    });

    testWidgets('should keep trips and show a banner when a refresh fails',
        (tester) async {
      final repo = _GatedTripRepository(
        tripsResult: Right([_trip('up', TripStatus.assigned)]),
      );
      final (_, list) = await _pumpScreen(tester, repo: repo);
      await _settle(tester);
      expect(find.text(TripsStrings.staleBannerMessage), findsNothing);

      repo.tripsResult = const Left(NetworkFailure());
      await list.load();
      await _settle(tester);

      expect(find.text(TripsStrings.staleBannerMessage), findsOneWidget);
      expect(find.byType(TripCard), findsOneWidget);
    });

    testWidgets('should explain the offline duty status over the list',
        (tester) async {
      await _pumpScreen(
        tester,
        repo: _GatedTripRepository(
          tripsResult: Right([_trip('up', TripStatus.assigned)]),
        ),
        online: false,
      );
      await _settle(tester);

      expect(find.text(TripsStrings.offlineOverlayTitle), findsOneWidget);
    });
  });
}
