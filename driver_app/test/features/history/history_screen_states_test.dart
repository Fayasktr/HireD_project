import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/history/domain/entities/history_page.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history_details.dart';
import 'package:driver_app/features/history/domain/usecases/observe_trip_history_changes.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/domain/value_objects/history_period.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/controllers/trip_history_list_controller.dart';
import 'package:driver_app/features/history/presentation/pages/pages/history_screen.dart';
import 'package:driver_app/features/history/presentation/pages/pages/trip_history_details_screen.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/history_list_skeleton.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/trip_history_card.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import 'fakes.dart';
import 'fixtures.dart';

Future<void> _pump(WidgetTester tester, Widget home) async {
  tester.view.physicalSize = const Size(390 * 3, 844 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);

  await tester.pumpWidget(MaterialApp(theme: AppTheme.lightTheme, home: home));
  await tester.pump();
}

/// The skeleton shimmer repeats forever, so never `pumpAndSettle` on it.
Future<void> _settle(WidgetTester tester) async {
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 600));
}

TripHistoryListController _controller(FakeTripHistoryRepository repo) =>
    TripHistoryListController(
      getTripHistory: GetTripHistory(repo),
      observeTripHistoryChanges: ObserveTripHistoryChanges(repo),
    );

void main() {
  group('HistoryScreen states', () {
    testWidgets('should show a skeleton while the first page loads', (
      tester,
    ) async {
      final repo = FakeTripHistoryRepository(
        historyResult: Right(
          HistoryPage(items: [historyTrip()], nextCursor: null),
        ),
        historyDelay: const Duration(milliseconds: 200),
      );
      await _pump(tester, HistoryScreen(controller: _controller(repo)));
      await tester.pump(const Duration(milliseconds: 50));

      expect(find.byType(HistoryListSkeleton), findsOneWidget);
      expect(find.byType(TripHistoryCard), findsNothing);

      await tester.pump(const Duration(milliseconds: 400));
      await _settle(tester);

      expect(find.byType(HistoryListSkeleton), findsNothing);
      expect(find.byType(TripHistoryCard), findsOneWidget);
    });

    testWidgets('should show the empty state without a clear action', (
      tester,
    ) async {
      final repo = FakeTripHistoryRepository(
        historyResult: Right(HistoryPage(items: const [], nextCursor: null)),
      );
      await _pump(tester, HistoryScreen(controller: _controller(repo)));
      await _settle(tester);

      expect(find.text(HistoryStrings.emptyAllTitle), findsOneWidget);
      expect(find.text(HistoryStrings.clearFilters), findsNothing);
    });

    testWidgets('should explain a filtered-empty list and clear its filters', (
      tester,
    ) async {
      final repo = FakeTripHistoryRepository(
        historyResult: Right(HistoryPage(items: const [], nextCursor: null)),
      );
      await _pump(tester, HistoryScreen(controller: _controller(repo)));
      await _settle(tester);

      await tester.tap(find.text(HistoryStrings.filterIssues));
      await _settle(tester);

      expect(find.text(HistoryStrings.emptyIssuesTitle), findsOneWidget);
      expect(find.text(HistoryStrings.clearFilters), findsOneWidget);

      await tester.tap(find.text(HistoryStrings.clearFilters));
      await _settle(tester);

      expect(repo.lastFilter, HistoryFilter.all);
      expect(find.text(HistoryStrings.emptyAllTitle), findsOneWidget);
    });

    testWidgets('should name the period when a past period is empty', (
      tester,
    ) async {
      final repo = FakeTripHistoryRepository(
        historyResult: Right(HistoryPage(items: const [], nextCursor: null)),
      );
      await _pump(tester, HistoryScreen(controller: _controller(repo)));
      await _settle(tester);

      await tester.tap(find.text(HistoryStrings.periodThisMonth));
      await _settle(tester);
      expect(find.text(HistoryStrings.periodSheetTitle), findsOneWidget);

      await tester.tap(find.text(HistoryStrings.periodLastMonth));
      await tester.pump();
      await tester.tap(find.text(HistoryStrings.periodApply));
      await _settle(tester);
      await _settle(tester);

      expect(repo.lastPeriod, isA<LastMonthPeriod>());
      expect(
        find.text(
          HistoryStrings.emptyAllInPeriodTitle(HistoryStrings.periodLastMonth),
        ),
        findsOneWidget,
      );
    });

    testWidgets('should keep trips and show a banner when a refresh fails', (
      tester,
    ) async {
      final repo = FakeTripHistoryRepository(
        historyResult: Right(
          HistoryPage(items: [historyTrip(tripCode: 'HD-7')], nextCursor: null),
        ),
      );
      final controller = _controller(repo);
      await _pump(tester, HistoryScreen(controller: controller));
      await _settle(tester);
      expect(find.text(HistoryStrings.listRefreshFailed), findsNothing);

      repo.historyResult = const Left(NetworkFailure());
      await controller.refresh();
      await _settle(tester);

      expect(find.text(HistoryStrings.listRefreshFailed), findsOneWidget);
      expect(find.byType(TripHistoryCard), findsOneWidget);
      expect(find.text(HistoryStrings.errorNoInternet), findsNothing);
    });

    testWidgets(
      'should show an end-of-list note when there are no more pages',
      (tester) async {
        final repo = FakeTripHistoryRepository(
          historyResult: Right(
            HistoryPage(items: [historyTrip()], nextCursor: null),
          ),
        );
        await _pump(tester, HistoryScreen(controller: _controller(repo)));
        await _settle(tester);

        expect(find.text(HistoryStrings.allCaughtUp), findsOneWidget);
      },
    );

    testWidgets('should explain an expired session on the list', (
      tester,
    ) async {
      final repo = FakeTripHistoryRepository(
        historyResult: const Left(UnauthorizedFailure()),
      );
      await _pump(tester, HistoryScreen(controller: _controller(repo)));
      await _settle(tester);

      expect(
        find.text(HistoryStrings.detailsErrorUnauthorizedTitle),
        findsOneWidget,
      );
      expect(find.text(HistoryStrings.tryAgain), findsOneWidget);
    });
  });

  group('TripHistoryDetailsScreen states', () {
    testWidgets('should show the header and a skeleton while loading', (
      tester,
    ) async {
      final summary = historyTrip(id: 'trip-1', tripCode: 'HD-55');
      final repo = FakeTripHistoryRepository(
        detailsResult: Right(
          historyTripDetails(id: 'trip-1', tripCode: 'HD-55'),
        ),
        detailsDelay: const Duration(milliseconds: 200),
      );
      await _pump(
        tester,
        TripHistoryDetailsScreen(
          tripId: 'trip-1',
          listSummary: summary,
          getTripHistoryDetails: GetTripHistoryDetails(repo),
        ),
      );
      await tester.pump(const Duration(milliseconds: 50));

      expect(find.textContaining('HD-55'), findsOneWidget);
      expect(find.text(HistoryStrings.payoutYourLabel), findsNothing);

      await tester.pump(const Duration(milliseconds: 400));
      await _settle(tester);

      expect(find.textContaining('HD-55'), findsOneWidget);
      expect(find.textContaining('Your payout'), findsOneWidget);
    });

    testWidgets('should offer a way back when the trip is not found', (
      tester,
    ) async {
      final repo = FakeTripHistoryRepository(
        detailsResult: const Left(NotFoundFailure()),
      );
      await _pump(
        tester,
        Navigator(
          onGenerateRoute: (_) => MaterialPageRoute<void>(
            builder: (_) => TripHistoryDetailsScreen(
              tripId: 'gone',
              getTripHistoryDetails: GetTripHistoryDetails(repo),
            ),
          ),
        ),
      );
      await _settle(tester);

      expect(find.text(HistoryStrings.notFoundTitle), findsOneWidget);
      expect(find.text(HistoryStrings.backToHistory), findsOneWidget);
      expect(find.text(HistoryStrings.tryAgain), findsNothing);
    });

    testWidgets('should explain an expired session', (tester) async {
      final repo = FakeTripHistoryRepository(
        detailsResult: const Left(UnauthorizedFailure()),
      );
      await _pump(
        tester,
        TripHistoryDetailsScreen(
          tripId: 'trip-1',
          getTripHistoryDetails: GetTripHistoryDetails(repo),
        ),
      );
      await _settle(tester);

      expect(
        find.text(HistoryStrings.detailsErrorUnauthorizedTitle),
        findsOneWidget,
      );
      expect(find.text(HistoryStrings.tryAgain), findsOneWidget);
    });

    testWidgets('should retry and recover after a network failure', (
      tester,
    ) async {
      final repo = FakeTripHistoryRepository(
        detailsResult: const Left(NetworkFailure()),
      );
      await _pump(
        tester,
        TripHistoryDetailsScreen(
          tripId: 'trip-1',
          getTripHistoryDetails: GetTripHistoryDetails(repo),
        ),
      );
      await _settle(tester);
      expect(find.text(HistoryStrings.errorTitle), findsOneWidget);

      repo.detailsResult = Right(historyTripDetails(id: 'trip-1'));
      await tester.tap(find.text(HistoryStrings.tryAgain));
      await _settle(tester);
      await _settle(tester);

      expect(find.text(HistoryStrings.errorTitle), findsNothing);
      expect(find.textContaining('Your payout'), findsOneWidget);
    });
  });
}
