import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_progress_stepper.dart';
import 'package:flutter/material.dart';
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

  testWidgets('vehicle change shows handover as 4th path node', (tester) async {
    final trip = sampleTrip(status: TripStatus.ongoing).copyWith(
      category: TripCategory.vehicleChange,
    );
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SizedBox(
            width: 360,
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

    expect(find.text(TripsStrings.stepStarted), findsOneWidget);
    expect(find.text(TripsStrings.stepHandover), findsOneWidget);
    expect(find.text('${TripsStrings.stepExpenses} ₹120'), findsOneWidget);
    expect(find.text(TripsStrings.stepCompleted), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
