import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/features/expenses/presentation/models/logged_expense.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_completion/trip_completed_screen.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_completion/trip_report_screen.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  Widget host(Widget screen) =>
      MaterialApp(theme: AppTheme.lightTheme, home: screen);

  group('TripCompletedScreen', () {
    testWidgets('should show payout, summary and both actions', (tester) async {
      await tester.pumpWidget(
        host(
          TripCompletedScreen(
            trip: sampleTrip(status: TripStatus.closed),
            walletCreditAmount: 855,
            newWalletBalance: 4105,
            durationLabel: '1h 20m',
            expensesTotal: 120,
          ),
        ),
      );
      await tester.pump(const Duration(seconds: 3));

      expect(find.text(TripsStrings.tripCompletedTitle), findsOneWidget);
      expect(find.text(TripsStrings.otpVerified), findsOneWidget);
      expect(find.text(TripsStrings.yourPayout), findsOneWidget);
      expect(find.text('₹855'), findsOneWidget);
      expect(
        find.text('${TripsStrings.newBalanceLabel} ₹4105'),
        findsOneWidget,
      );
      expect(find.text('1h 20m'), findsOneWidget);
      expect(find.text(TripsStrings.viewTripReport), findsOneWidget);
      expect(find.text(TripsStrings.backToTrips), findsOneWidget);

      // Leave the tree so the confetti controller stops cleanly.
      await tester.pumpWidget(const SizedBox());
    });

    testWidgets('should pop with leaveToTrips from Back to trips', (
      tester,
    ) async {
      Object? result;
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: Builder(
            builder: (context) => Scaffold(
              body: Center(
                child: TextButton(
                  onPressed: () async {
                    result = await Navigator.of(context).push<Object?>(
                      MaterialPageRoute<Object?>(
                        builder: (_) => TripCompletedScreen(
                          trip: sampleTrip(status: TripStatus.closed),
                          walletCreditAmount: 500,
                        ),
                      ),
                    );
                  },
                  child: const Text('open'),
                ),
              ),
            ),
          ),
        ),
      );

      await tester.tap(find.text('open'));
      await tester.pump(const Duration(seconds: 1));
      await tester.pump(const Duration(seconds: 1));
      await tester.tap(find.text(TripsStrings.backToTrips));
      await tester.pump(const Duration(seconds: 1));
      await tester.pump(const Duration(seconds: 3));

      // The completion screen pops with its own "leave" sentinel.
      expect(result, isNotNull);
    });
  });

  group('TripReportScreen', () {
    testWidgets('should list expenses and payout without invented times', (
      tester,
    ) async {
      await tester.pumpWidget(
        host(
          TripReportScreen(
            trip: sampleTrip(status: TripStatus.closed),
            walletCreditAmount: 855,
            durationLabel: '1h 20m',
            expensesTotal: 150,
            expenses: const [
              LoggedExpense(id: '1', type: 'Toll', amount: 100),
              LoggedExpense(id: '2', type: 'Parking', amount: 50),
            ],
          ),
        ),
      );
      await tester.pump(const Duration(seconds: 2));

      expect(find.text(TripsStrings.tripReportTitle), findsOneWidget);
      expect(find.text('Toll'), findsOneWidget);
      expect(find.text('Parking'), findsOneWidget);
      expect(find.text('₹150'), findsOneWidget);
      expect(find.text(TripsStrings.creditedBadge), findsOneWidget);
      expect(find.text('₹855'), findsOneWidget);
      // No hardcoded fallback time; unknown times render a neutral dash.
      expect(find.textContaining('10:34'), findsNothing);
      expect(
        find.text('${TripsStrings.startedPrefix} ${TripsStrings.noTime}'),
        findsOneWidget,
      );
      expect(
        find.text('${TripsStrings.closedPrefix} ${TripsStrings.noTime}'),
        findsOneWidget,
      );
    });

    testWidgets('should show the empty-expenses message', (tester) async {
      await tester.pumpWidget(
        host(
          TripReportScreen(
            trip: sampleTrip(status: TripStatus.closed),
            walletCreditAmount: 400,
            hadNoExpenses: true,
          ),
        ),
      );
      await tester.pump(const Duration(seconds: 2));

      expect(find.text(TripsStrings.noExpensesOnTrip), findsOneWidget);
    });

    testWidgets('should pop with leaveToTrips from Back to trips', (
      tester,
    ) async {
      Object? result;
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: Builder(
            builder: (context) => Scaffold(
              body: Center(
                child: TextButton(
                  onPressed: () async {
                    result = await Navigator.of(context).push<Object?>(
                      MaterialPageRoute<Object?>(
                        builder: (_) => TripReportScreen(
                          trip: sampleTrip(status: TripStatus.closed),
                          walletCreditAmount: 400,
                        ),
                      ),
                    );
                  },
                  child: const Text('open'),
                ),
              ),
            ),
          ),
        ),
      );

      await tester.tap(find.text('open'));
      await tester.pump(const Duration(seconds: 1));
      await tester.pump(const Duration(seconds: 2));
      await tester.tap(find.text(TripsStrings.backToTrips));
      await tester.pump(const Duration(seconds: 1));

      expect(identical(result, TripReportScreen.leaveToTrips), isTrue);
    });
  });
}
