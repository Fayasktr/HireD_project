import 'package:driver_app/features/concern/domain/entities/concern_status.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_latest_concern.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_details_bottom_bar.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  Widget wrap(Widget child) {
    return MaterialApp(home: Scaffold(body: child));
  }

  TripLatestConcern concern(ConcernStatus status) {
    return TripLatestConcern(
      id: 'con-1',
      type: ConcernType.preTrip,
      reason: 'VEHICLE_ISSUE',
      description: 'Engine issue',
      status: status,
      createdAt: DateTime.utc(2026, 10, 16),
      remark: status == ConcernStatus.approved
          ? 'Reviewed and approved by operations.'
          : null,
    );
  }

  testWidgets(
    'should hide Start trip when assigned concern is approved',
    (tester) async {
      await tester.pumpWidget(
        wrap(
          TripDetailsBottomBar(
            trip: sampleTrip(
              status: TripStatus.assigned,
              latestConcern: concern(ConcernStatus.approved),
            ),
            canCloseTrip: false,
            expensesReady: false,
            expensesTotal: 0,
            onStartTrip: () {},
          ),
        ),
      );

      expect(find.text(TripsStrings.startTrip), findsNothing);
      expect(
        find.text(TripsStrings.concernApprovedAssignedHint),
        findsOneWidget,
      );
    },
  );

  testWidgets(
    'should hide Add expense when ongoing concern is approved',
    (tester) async {
      await tester.pumpWidget(
        wrap(
          TripDetailsBottomBar(
            trip: sampleTrip(
              status: TripStatus.ongoing,
              latestConcern: concern(ConcernStatus.approved),
            ),
            canCloseTrip: true,
            expensesReady: true,
            expensesTotal: 100,
            onAddExpense: () {},
            onCloseTrip: () {},
          ),
        ),
      );

      expect(find.text(TripsStrings.addExpense), findsNothing);
      expect(find.text(TripsStrings.closeTrip), findsOneWidget);
      expect(
        find.text(TripsStrings.concernApprovedOngoingHint),
        findsOneWidget,
      );
    },
  );

  testWidgets(
    'should hide Start when assigned concern is pending review',
    (tester) async {
      await tester.pumpWidget(
        wrap(
          TripDetailsBottomBar(
            trip: sampleTrip(
              status: TripStatus.assigned,
              latestConcern: concern(ConcernStatus.pendingReview),
            ),
            canCloseTrip: false,
            expensesReady: false,
            expensesTotal: 0,
            onStartTrip: () {},
          ),
        ),
      );

      expect(find.text(TripsStrings.startTrip), findsNothing);
      expect(find.text(TripsStrings.concernUnderReview), findsOneWidget);
    },
  );

  testWidgets(
    'should keep Start when assigned concern is rejected and not locked',
    (tester) async {
      await tester.pumpWidget(
        wrap(
          TripDetailsBottomBar(
            trip: sampleTrip(
              status: TripStatus.assigned,
              latestConcern: concern(ConcernStatus.rejected),
            ),
            canCloseTrip: false,
            expensesReady: false,
            expensesTotal: 0,
            onStartTrip: () {},
          ),
        ),
      );

      expect(find.text(TripsStrings.startTrip), findsOneWidget);
    },
  );
}
