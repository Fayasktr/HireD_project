import 'package:driver_app/features/trips/domain/entities/trip_b2c_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_details_header.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_type_chips.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  test('tripTypeSummary includes entity, category, and b2c type', () {
    final trip = sampleTrip().copyWith(
      entityType: TripEntityType.b2c,
      category: TripCategory.delivery,
      b2cType: TripB2cType.roundTrip,
    );
    expect(
      TripsStrings.tripTypeSummary(trip),
      'B2C · Delivery · Round trip',
    );
  });

  testWidgets('header shows trip type chips from parsed classification', (
    tester,
  ) async {
    final trip = sampleTrip(status: TripStatus.assigned).copyWith(
      entityType: TripEntityType.b2b,
      category: TripCategory.vehicleChange,
    );

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: TripDetailsHeader(trip: trip),
        ),
      ),
    );

    expect(find.byType(TripTypeChips), findsOneWidget);
    expect(find.text('B2B'), findsOneWidget);
    expect(find.text('Vehicle change'), findsOneWidget);
  });
}
