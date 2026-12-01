import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/history/domain/entities/history_page.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history_details.dart';
import 'package:driver_app/features/history/domain/usecases/observe_trip_history_changes.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/controllers/trip_history_list_controller.dart';
import 'package:driver_app/features/history/presentation/pages/pages/history_screen.dart';
import 'package:driver_app/features/history/presentation/pages/pages/trip_history_details_screen.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/history_filter_chips.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/outcome_badge.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/trip_history_card.dart';
import 'package:driver_app/features/history/presentation/view_models/history_trip_view_model.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import 'fakes.dart';
import 'fixtures.dart';

Future<void> _pump(WidgetTester tester, Widget home) async {
  tester.view.physicalSize = const Size(390 * 3, 844 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);

  await tester.pumpWidget(
    MaterialApp(theme: AppTheme.lightTheme, home: home),
  );
  await tester.pump();
}

void main() {
  group('HistoryFilterChips', () {
    testWidgets('should expose All Completed and Issues labels', (tester) async {
      HistoryFilter? selected;
      await _pump(
        tester,
        Scaffold(
          body: HistoryFilterChips(
            selected: HistoryFilter.all,
            onSelected: (f) => selected = f,
          ),
        ),
      );

      expect(find.text(HistoryStrings.filterAll), findsOneWidget);
      expect(find.text(HistoryStrings.filterCompleted), findsOneWidget);
      expect(find.text(HistoryStrings.filterIssues), findsOneWidget);

      await tester.tap(find.text(HistoryStrings.filterCompleted));
      await tester.pump();
      expect(selected, HistoryFilter.completed);
    });
  });

  group('TripHistoryCard', () {
    testWidgets('should render outcome badge and payout text from view model',
        (tester) async {
      final trip = historyTrip();
      final vm = HistoryTripViewModel.fromEntity(trip);
      var tapped = false;

      await _pump(
        tester,
        Scaffold(
          body: SingleChildScrollView(
            child: TripHistoryCard(
              viewModel: vm,
              onTap: () => tapped = true,
            ),
          ),
        ),
      );

      expect(find.byType(OutcomeBadge), findsOneWidget);
      expect(find.textContaining(vm.payoutText), findsOneWidget);

      await tester.tap(find.byType(InkWell).first);
      await tester.pump();
      expect(tapped, isTrue);
    });
  });

  group('HistoryScreen list', () {
    testWidgets(
        'should expose loaded trips from controller after successful load',
        (tester) async {
      final repo = FakeTripHistoryRepository(
        historyResult: Right(
          HistoryPage(
            items: [historyTrip(tripCode: 'HD-1024')],
            nextCursor: null,
          ),
        ),
      );
      final controller = TripHistoryListController(
        getTripHistory: GetTripHistory(repo),
        observeTripHistoryChanges: ObserveTripHistoryChanges(repo),
      );

      await controller.load();

      expect(controller.phase, TripHistoryListPhase.loaded);
      expect(controller.items.single.tripCode, 'HD-1024');
    });

    testWidgets(
        'should request next page with cursor when scrolled near the end',
        (tester) async {
      final firstPage = List.generate(
        8,
        (i) => historyTrip(
          id: 't$i',
          tripCode: 'HD-$i',
          endedAt: DateTime(2026, 10, 10 - i),
        ),
      );
      final repo = FakeTripHistoryRepository(
        historyResult: Right(
          HistoryPage(items: firstPage, nextCursor: 'cursor-2'),
        ),
      );
      final controller = TripHistoryListController(
        getTripHistory: GetTripHistory(repo),
        observeTripHistoryChanges: ObserveTripHistoryChanges(repo),
      );

      await _pump(tester, HistoryScreen(controller: controller));
      await tester.pumpAndSettle();
      expect(controller.items, hasLength(8));
      expect(repo.lastCursor, isNull);

      repo.historyResult = Right(
        HistoryPage(
          items: [
            historyTrip(
              id: 't99',
              tripCode: 'HD-99',
              endedAt: DateTime(2026, 9, 1),
            ),
          ],
          nextCursor: null,
        ),
      );

      final tripList = find.byWidgetPredicate(
        (widget) =>
            widget is ListView &&
            widget.scrollDirection == Axis.vertical,
      );
      await tester.drag(tripList, const Offset(0, -4000));
      await tester.pumpAndSettle();

      expect(repo.lastCursor, 'cursor-2');
      expect(controller.items.any((t) => t.id == 't99'), isTrue);
    });

    testWidgets('should show network error state with retry on list failure',
        (tester) async {
      final repo = FakeTripHistoryRepository(
        historyResult: const Left(NetworkFailure()),
      );
      final controller = TripHistoryListController(
        getTripHistory: GetTripHistory(repo),
        observeTripHistoryChanges: ObserveTripHistoryChanges(repo),
      );

      await _pump(tester, HistoryScreen(controller: controller));
      await tester.pumpAndSettle();

      expect(find.text(HistoryStrings.errorNoInternet), findsOneWidget);
      expect(find.text(HistoryStrings.listErrorBody), findsOneWidget);
      expect(find.text(HistoryStrings.tryAgain), findsOneWidget);
    });
  });

  group('TripHistoryDetailsScreen', () {
    testWidgets('should show loaded payout for a credited trip', (tester) async {
      final details = historyTripDetails(id: 'trip-hd-1024', tripCode: 'HD-1024');
      final repo = FakeTripHistoryRepository(detailsResult: Right(details));

      await _pump(
        tester,
        TripHistoryDetailsScreen(
          tripId: details.id,
          getTripHistoryDetails: GetTripHistoryDetails(repo),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Trip details'), findsOneWidget);
      expect(find.textContaining('Your payout'), findsOneWidget);
      expect(find.textContaining('Trip fare'), findsNothing);
      expect(find.textContaining('Your rate'), findsNothing);
    });

    testWidgets('should show not-found state when details return 404',
        (tester) async {
      final repo = FakeTripHistoryRepository(
        detailsResult: const Left(NotFoundFailure()),
      );

      await _pump(
        tester,
        TripHistoryDetailsScreen(
          tripId: 'missing',
          getTripHistoryDetails: GetTripHistoryDetails(repo),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text(HistoryStrings.notFoundTitle), findsOneWidget);
    });

    testWidgets('should show error state with retry when network fails',
        (tester) async {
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
      await tester.pumpAndSettle();

      expect(find.text(HistoryStrings.errorTitle), findsOneWidget);
      expect(find.text(HistoryStrings.tryAgain), findsOneWidget);
    });
  });
}
