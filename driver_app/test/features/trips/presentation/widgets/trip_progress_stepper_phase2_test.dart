import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_leg.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_progress_stepper.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  testWidgets('hides for assigned trips', (tester) async {
    final trip = sampleTrip(status: TripStatus.assigned);
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: TripProgressStepper(
            trip: trip,
            expensesReady: false,
            expensesTotal: 0,
          ),
        ),
      ),
    );
    expect(find.byType(TripProgressStepper), findsOneWidget);
    expect(find.text(TripsStrings.tripInProgress), findsNothing);
  });

  testWidgets('delivery shows 3 steps with connectors', (tester) async {
    final trip = sampleTrip(status: TripStatus.ongoing).copyWith(
      category: TripCategory.delivery,
    );
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SizedBox(
            width: 360,
            child: TripProgressStepper(
              trip: trip,
              expensesReady: false,
              expensesTotal: 0,
            ),
          ),
        ),
      ),
    );
    await tester.pump();

    expect(find.text(TripsStrings.tripInProgress), findsOneWidget);
    expect(find.text(TripsStrings.stepStarted), findsOneWidget);
    expect(find.text(TripsStrings.stepExpenses), findsOneWidget);
    expect(find.text(TripsStrings.stepCompleted), findsOneWidget);
    expect(find.text(TripsStrings.stepHandover), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('vehicle change exchange shows 6 leg steps', (tester) async {
    final trip = sampleTrip(
      status: TripStatus.ongoing,
      category: TripCategory.vehicleChange,
      legs: [
        TripLeg(
          id: 'l1',
          code: 'L1',
          legIndex: 1,
          status: TripStatus.ongoing,
          pickup: samplePickup,
          destination: sampleDrop,
          hasExpenses: true,
        ),
        TripLeg(
          id: 'l2',
          code: 'L2',
          legIndex: 2,
          status: TripStatus.assigned,
          pickup: samplePickup,
          destination: sampleDrop,
        ),
      ],
    );
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SizedBox(
            width: 400,
            child: TripProgressStepper(
              trip: trip,
              expensesReady: true,
              expensesTotal: 120,
            ),
          ),
        ),
      ),
    );
    await tester.pump();

    expect(find.text(TripsStrings.vehicleChangeInProgress), findsOneWidget);
    expect(find.text(TripsStrings.stepLeg1Started), findsOneWidget);
    expect(find.text(TripsStrings.stepLeg1Expenses), findsOneWidget);
    expect(find.text(TripsStrings.stepLeg1Closed), findsOneWidget);
    expect(find.text(TripsStrings.stepLeg2Started), findsOneWidget);
    expect(find.text(TripsStrings.stepLeg2Expenses), findsOneWidget);
    expect(find.text(TripsStrings.stepExchangeCompleted), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
