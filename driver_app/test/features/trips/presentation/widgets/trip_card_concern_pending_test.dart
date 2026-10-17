import 'package:driver_app/features/concern/domain/entities/concern_status.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/home/presentation/widgets/trip_card.dart';
import 'package:driver_app/features/trips/domain/entities/trip_latest_concern.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  Widget wrap(Widget child) {
    return MaterialApp(home: Scaffold(body: child));
  }

  TripLatestConcern concern({
    ConcernStatus status = ConcernStatus.pendingReview,
    ConcernType type = ConcernType.preTrip,
    String reason = 'VEHICLE_ISSUE',
    String? remark,
  }) {
    return TripLatestConcern(
      id: 'con-1',
      type: type,
      reason: reason,
      description: 'Test description',
      status: status,
      createdAt: DateTime.utc(2026, 10, 16),
      remark: remark,
    );
  }

  testWidgets(
    'should show Concern under review for PENDING_REVIEW',
    (tester) async {
      await tester.pumpWidget(
        wrap(
          TripCard(
            trip: sampleTrip(latestConcern: concern()),
            canCloseTrip: false,
            onTap: () {},
            onRaiseConcern: () {},
          ),
        ),
      );

      expect(find.text(TripsStrings.concernUnderReview), findsOneWidget);
      expect(find.text('Pre-trip · Vehicle Issue'), findsOneWidget);
      expect(find.text(TripsStrings.raiseConcern), findsNothing);
    },
  );

  testWidgets(
    'should show Concern approved with remark for APPROVED',
    (tester) async {
      await tester.pumpWidget(
        wrap(
          TripCard(
            trip: sampleTrip(
              status: TripStatus.ongoing,
              latestConcern: concern(
                status: ConcernStatus.approved,
                type: ConcernType.emergency,
                reason: 'ACCIDENT',
                remark: 'Reviewed and approved by operations.',
              ),
            ),
            canCloseTrip: false,
            onTap: () {},
            onAddExpense: () {},
            onCloseTrip: () {},
          ),
        ),
      );

      expect(find.text(TripsStrings.concernApproved), findsOneWidget);
      expect(find.text('Emergency · Accident'), findsOneWidget);
      expect(
        find.text('Reviewed and approved by operations.'),
        findsOneWidget,
      );
      expect(find.text(TripsStrings.addExpense), findsOneWidget);
    },
  );

  testWidgets(
    'should show Concern rejected for REJECTED',
    (tester) async {
      await tester.pumpWidget(
        wrap(
          TripCard(
            trip: sampleTrip(
              latestConcern: concern(
                status: ConcernStatus.rejected,
                remark: 'Please continue with the trip.',
              ),
            ),
            canCloseTrip: false,
            onTap: () {},
            onRaiseConcern: () {},
          ),
        ),
      );

      expect(find.text(TripsStrings.concernRejected), findsOneWidget);
      expect(find.text('Please continue with the trip.'), findsOneWidget);
    },
  );

  testWidgets(
    'should keep Raise a concern when assigned without latest concern',
    (tester) async {
      await tester.pumpWidget(
        wrap(
          TripCard(
            trip: sampleTrip(status: TripStatus.assigned),
            canCloseTrip: false,
            onTap: () {},
            onRaiseConcern: () {},
          ),
        ),
      );

      expect(find.text(TripsStrings.concernUnderReview), findsNothing);
      expect(find.text(TripsStrings.concernApproved), findsNothing);
      expect(find.text(TripsStrings.raiseConcern), findsOneWidget);
    },
  );
}
